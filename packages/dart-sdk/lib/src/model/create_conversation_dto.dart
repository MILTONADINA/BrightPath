//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_conversation_dto.g.dart';

/// CreateConversationDto
///
/// Properties:
/// * [type]
/// * [name] - Group conversation title
/// * [participantIds] - User IDs to add as participants (creator added automatically)
@BuiltValue()
abstract class CreateConversationDto
    implements Built<CreateConversationDto, CreateConversationDtoBuilder> {
  @BuiltValueField(wireName: r'type')
  CreateConversationDtoTypeEnum get type;
  // enum typeEnum {  direct,  group,  };

  /// Group conversation title
  @BuiltValueField(wireName: r'name')
  String? get name;

  /// User IDs to add as participants (creator added automatically)
  @BuiltValueField(wireName: r'participant_ids')
  BuiltList<String> get participantIds;

  CreateConversationDto._();

  factory CreateConversationDto([
    void updates(CreateConversationDtoBuilder b),
  ]) = _$CreateConversationDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateConversationDtoBuilder b) =>
      b..type = CreateConversationDtoTypeEnum.valueOf('direct');

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateConversationDto> get serializer =>
      _$CreateConversationDtoSerializer();
}

class _$CreateConversationDtoSerializer
    implements PrimitiveSerializer<CreateConversationDto> {
  @override
  final Iterable<Type> types = const [
    CreateConversationDto,
    _$CreateConversationDto,
  ];

  @override
  final String wireName = r'CreateConversationDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateConversationDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'type';
    yield serializers.serialize(
      object.type,
      specifiedType: const FullType(CreateConversationDtoTypeEnum),
    );
    if (object.name != null) {
      yield r'name';
      yield serializers.serialize(
        object.name,
        specifiedType: const FullType(String),
      );
    }
    yield r'participant_ids';
    yield serializers.serialize(
      object.participantIds,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateConversationDto object, {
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
    required CreateConversationDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'type':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      CreateConversationDtoTypeEnum,
                    ),
                  )
                  as CreateConversationDtoTypeEnum;
          result.type = valueDes;
          break;
        case r'name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.name = valueDes;
          break;
        case r'participant_ids':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.participantIds.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreateConversationDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateConversationDtoBuilder();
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

class CreateConversationDtoTypeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'direct')
  static const CreateConversationDtoTypeEnum direct =
      _$createConversationDtoTypeEnum_direct;
  @BuiltValueEnumConst(wireName: r'group')
  static const CreateConversationDtoTypeEnum group =
      _$createConversationDtoTypeEnum_group;

  static Serializer<CreateConversationDtoTypeEnum> get serializer =>
      _$createConversationDtoTypeEnumSerializer;

  const CreateConversationDtoTypeEnum._(String name) : super(name);

  static BuiltSet<CreateConversationDtoTypeEnum> get values =>
      _$createConversationDtoTypeEnumValues;
  static CreateConversationDtoTypeEnum valueOf(String name) =>
      _$createConversationDtoTypeEnumValueOf(name);
}
