//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'get_parents_by_ids_dto.g.dart';

/// GetParentsByIdsDto
///
/// Properties:
/// * [ids] - List of parent user IDs to retrieve
@BuiltValue()
abstract class GetParentsByIdsDto
    implements Built<GetParentsByIdsDto, GetParentsByIdsDtoBuilder> {
  /// List of parent user IDs to retrieve
  @BuiltValueField(wireName: r'ids')
  BuiltList<String> get ids;

  GetParentsByIdsDto._();

  factory GetParentsByIdsDto([void updates(GetParentsByIdsDtoBuilder b)]) =
      _$GetParentsByIdsDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(GetParentsByIdsDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<GetParentsByIdsDto> get serializer =>
      _$GetParentsByIdsDtoSerializer();
}

class _$GetParentsByIdsDtoSerializer
    implements PrimitiveSerializer<GetParentsByIdsDto> {
  @override
  final Iterable<Type> types = const [GetParentsByIdsDto, _$GetParentsByIdsDto];

  @override
  final String wireName = r'GetParentsByIdsDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    GetParentsByIdsDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'ids';
    yield serializers.serialize(
      object.ids,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    GetParentsByIdsDto object, {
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
    required GetParentsByIdsDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'ids':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.ids.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  GetParentsByIdsDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = GetParentsByIdsDtoBuilder();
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
