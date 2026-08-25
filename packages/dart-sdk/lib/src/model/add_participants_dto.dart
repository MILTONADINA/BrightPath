//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'add_participants_dto.g.dart';

/// AddParticipantsDto
///
/// Properties:
/// * [userIds] - User IDs to add
@BuiltValue()
abstract class AddParticipantsDto
    implements Built<AddParticipantsDto, AddParticipantsDtoBuilder> {
  /// User IDs to add
  @BuiltValueField(wireName: r'userIds')
  BuiltList<String> get userIds;

  AddParticipantsDto._();

  factory AddParticipantsDto([void updates(AddParticipantsDtoBuilder b)]) =
      _$AddParticipantsDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AddParticipantsDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AddParticipantsDto> get serializer =>
      _$AddParticipantsDtoSerializer();
}

class _$AddParticipantsDtoSerializer
    implements PrimitiveSerializer<AddParticipantsDto> {
  @override
  final Iterable<Type> types = const [AddParticipantsDto, _$AddParticipantsDto];

  @override
  final String wireName = r'AddParticipantsDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AddParticipantsDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'userIds';
    yield serializers.serialize(
      object.userIds,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AddParticipantsDto object, {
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
    required AddParticipantsDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'userIds':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.userIds.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AddParticipantsDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AddParticipantsDtoBuilder();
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
