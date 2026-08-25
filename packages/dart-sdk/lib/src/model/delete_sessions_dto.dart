//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'delete_sessions_dto.g.dart';

/// DeleteSessionsDto
///
/// Properties:
/// * [sessionIds] - Session IDs to terminate
@BuiltValue()
abstract class DeleteSessionsDto
    implements Built<DeleteSessionsDto, DeleteSessionsDtoBuilder> {
  /// Session IDs to terminate
  @BuiltValueField(wireName: r'sessionIds')
  BuiltList<String> get sessionIds;

  DeleteSessionsDto._();

  factory DeleteSessionsDto([void updates(DeleteSessionsDtoBuilder b)]) =
      _$DeleteSessionsDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(DeleteSessionsDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<DeleteSessionsDto> get serializer =>
      _$DeleteSessionsDtoSerializer();
}

class _$DeleteSessionsDtoSerializer
    implements PrimitiveSerializer<DeleteSessionsDto> {
  @override
  final Iterable<Type> types = const [DeleteSessionsDto, _$DeleteSessionsDto];

  @override
  final String wireName = r'DeleteSessionsDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    DeleteSessionsDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'sessionIds';
    yield serializers.serialize(
      object.sessionIds,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    DeleteSessionsDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(
      serializers,
      object,
      specifiedType: specifiedType,
    ).toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required DeleteSessionsDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'sessionIds':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.sessionIds.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  DeleteSessionsDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = DeleteSessionsDtoBuilder();
    final serializedList = (serialized as Iterable<Object?>).toList();
    final unhandled = <Object?>[];
    _deserializeProperties(
      serializers,
      serialized,
      specifiedType: specifiedType,
      serializedList: serializedList,
      unhandled: unhandled,
      result: result,
    );
    return result.build();
  }
}
