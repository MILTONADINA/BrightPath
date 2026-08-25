//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'recipient_item_dto.g.dart';

/// RecipientItemDto
///
/// Properties:
/// * [recipientId]
/// * [recipientType]
@BuiltValue()
abstract class RecipientItemDto
    implements Built<RecipientItemDto, RecipientItemDtoBuilder> {
  @BuiltValueField(wireName: r'recipient_id')
  String get recipientId;

  @BuiltValueField(wireName: r'recipient_type')
  RecipientItemDtoRecipientTypeEnum get recipientType;
  // enum recipientTypeEnum {  student,  parent,  staff,  };

  RecipientItemDto._();

  factory RecipientItemDto([void updates(RecipientItemDtoBuilder b)]) =
      _$RecipientItemDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecipientItemDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecipientItemDto> get serializer =>
      _$RecipientItemDtoSerializer();
}

class _$RecipientItemDtoSerializer
    implements PrimitiveSerializer<RecipientItemDto> {
  @override
  final Iterable<Type> types = const [RecipientItemDto, _$RecipientItemDto];

  @override
  final String wireName = r'RecipientItemDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecipientItemDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'recipient_id';
    yield serializers.serialize(
      object.recipientId,
      specifiedType: const FullType(String),
    );
    yield r'recipient_type';
    yield serializers.serialize(
      object.recipientType,
      specifiedType: const FullType(RecipientItemDtoRecipientTypeEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RecipientItemDto object, {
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
    required RecipientItemDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'recipient_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.recipientId = valueDes;
          break;
        case r'recipient_type':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      RecipientItemDtoRecipientTypeEnum,
                    ),
                  )
                  as RecipientItemDtoRecipientTypeEnum;
          result.recipientType = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RecipientItemDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecipientItemDtoBuilder();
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

class RecipientItemDtoRecipientTypeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'student')
  static const RecipientItemDtoRecipientTypeEnum student =
      _$recipientItemDtoRecipientTypeEnum_student;
  @BuiltValueEnumConst(wireName: r'parent')
  static const RecipientItemDtoRecipientTypeEnum parent =
      _$recipientItemDtoRecipientTypeEnum_parent;
  @BuiltValueEnumConst(wireName: r'staff')
  static const RecipientItemDtoRecipientTypeEnum staff =
      _$recipientItemDtoRecipientTypeEnum_staff;

  static Serializer<RecipientItemDtoRecipientTypeEnum> get serializer =>
      _$recipientItemDtoRecipientTypeEnumSerializer;

  const RecipientItemDtoRecipientTypeEnum._(String name) : super(name);

  static BuiltSet<RecipientItemDtoRecipientTypeEnum> get values =>
      _$recipientItemDtoRecipientTypeEnumValues;
  static RecipientItemDtoRecipientTypeEnum valueOf(String name) =>
      _$recipientItemDtoRecipientTypeEnumValueOf(name);
}
