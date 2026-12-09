//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_purpose_grant_dto.g.dart';

/// CreatePurposeGrantDto
///
/// Properties:
/// * [intentId] - Idempotency key
/// * [holderUserId] - User the grant is for
/// * [purpose] - The single purpose granted; purposes never inherit
/// * [validTo] - FR-024: instant the grant stops satisfying its purpose (ISO 8601, in the future). Required: every research data grant expires
@BuiltValue()
abstract class CreatePurposeGrantDto
    implements Built<CreatePurposeGrantDto, CreatePurposeGrantDtoBuilder> {
  /// Idempotency key
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// User the grant is for
  @BuiltValueField(wireName: r'holder_user_id')
  String get holderUserId;

  /// The single purpose granted; purposes never inherit
  @BuiltValueField(wireName: r'purpose')
  CreatePurposeGrantDtoPurposeEnum get purpose;
  // enum purposeEnum {  draft_access,  participant_data,  public_disclosure,  };

  /// FR-024: instant the grant stops satisfying its purpose (ISO 8601, in the future). Required: every research data grant expires
  @BuiltValueField(wireName: r'valid_to')
  DateTime get validTo;

  CreatePurposeGrantDto._();

  factory CreatePurposeGrantDto([
    void updates(CreatePurposeGrantDtoBuilder b),
  ]) = _$CreatePurposeGrantDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreatePurposeGrantDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreatePurposeGrantDto> get serializer =>
      _$CreatePurposeGrantDtoSerializer();
}

class _$CreatePurposeGrantDtoSerializer
    implements PrimitiveSerializer<CreatePurposeGrantDto> {
  @override
  final Iterable<Type> types = const [
    CreatePurposeGrantDto,
    _$CreatePurposeGrantDto,
  ];

  @override
  final String wireName = r'CreatePurposeGrantDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreatePurposeGrantDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'holder_user_id';
    yield serializers.serialize(
      object.holderUserId,
      specifiedType: const FullType(String),
    );
    yield r'purpose';
    yield serializers.serialize(
      object.purpose,
      specifiedType: const FullType(CreatePurposeGrantDtoPurposeEnum),
    );
    yield r'valid_to';
    yield serializers.serialize(
      object.validTo,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CreatePurposeGrantDto object, {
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
    required CreatePurposeGrantDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'holder_user_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.holderUserId = valueDes;
          break;
        case r'purpose':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      CreatePurposeGrantDtoPurposeEnum,
                    ),
                  )
                  as CreatePurposeGrantDtoPurposeEnum;
          result.purpose = valueDes;
          break;
        case r'valid_to':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.validTo = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreatePurposeGrantDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreatePurposeGrantDtoBuilder();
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

class CreatePurposeGrantDtoPurposeEnum extends EnumClass {
  /// The single purpose granted; purposes never inherit
  @BuiltValueEnumConst(wireName: r'draft_access')
  static const CreatePurposeGrantDtoPurposeEnum draftAccess =
      _$createPurposeGrantDtoPurposeEnum_draftAccess;

  /// The single purpose granted; purposes never inherit
  @BuiltValueEnumConst(wireName: r'participant_data')
  static const CreatePurposeGrantDtoPurposeEnum participantData =
      _$createPurposeGrantDtoPurposeEnum_participantData;

  /// The single purpose granted; purposes never inherit
  @BuiltValueEnumConst(wireName: r'public_disclosure')
  static const CreatePurposeGrantDtoPurposeEnum publicDisclosure =
      _$createPurposeGrantDtoPurposeEnum_publicDisclosure;

  static Serializer<CreatePurposeGrantDtoPurposeEnum> get serializer =>
      _$createPurposeGrantDtoPurposeEnumSerializer;

  const CreatePurposeGrantDtoPurposeEnum._(String name) : super(name);

  static BuiltSet<CreatePurposeGrantDtoPurposeEnum> get values =>
      _$createPurposeGrantDtoPurposeEnumValues;
  static CreatePurposeGrantDtoPurposeEnum valueOf(String name) =>
      _$createPurposeGrantDtoPurposeEnumValueOf(name);
}
