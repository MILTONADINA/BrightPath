//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_publish_policy_dto.g.dart';

/// TertiaryPublishPolicyDto
///
/// Properties:
/// * [organizationId] - School (organization) leaf
/// * [intentId] - Client intent id for idempotent replay
/// * [policyKind]
/// * [body] - Approved policy values; shape depends on policy_kind and has no default
@BuiltValue()
abstract class TertiaryPublishPolicyDto
    implements
        Built<TertiaryPublishPolicyDto, TertiaryPublishPolicyDtoBuilder> {
  /// School (organization) leaf
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  /// Client intent id for idempotent replay
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'policy_kind')
  TertiaryPublishPolicyDtoPolicyKindEnum get policyKind;
  // enum policyKindEnum {  qualification,  programme,  grading,  award,  fee,  accommodation,  examination,  waitlist,  standing,  deferral,  clearance,  admission_number_format,  alumni_invitation,  };

  /// Approved policy values; shape depends on policy_kind and has no default
  @BuiltValueField(wireName: r'body')
  BuiltMap<String, JsonObject?> get body;

  TertiaryPublishPolicyDto._();

  factory TertiaryPublishPolicyDto([
    void updates(TertiaryPublishPolicyDtoBuilder b),
  ]) = _$TertiaryPublishPolicyDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TertiaryPublishPolicyDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryPublishPolicyDto> get serializer =>
      _$TertiaryPublishPolicyDtoSerializer();
}

class _$TertiaryPublishPolicyDtoSerializer
    implements PrimitiveSerializer<TertiaryPublishPolicyDto> {
  @override
  final Iterable<Type> types = const [
    TertiaryPublishPolicyDto,
    _$TertiaryPublishPolicyDto,
  ];

  @override
  final String wireName = r'TertiaryPublishPolicyDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryPublishPolicyDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'policy_kind';
    yield serializers.serialize(
      object.policyKind,
      specifiedType: const FullType(TertiaryPublishPolicyDtoPolicyKindEnum),
    );
    yield r'body';
    yield serializers.serialize(
      object.body,
      specifiedType: const FullType(BuiltMap, [
        FullType(String),
        FullType.nullable(JsonObject),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TertiaryPublishPolicyDto object, {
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
    required TertiaryPublishPolicyDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
          break;
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'policy_kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TertiaryPublishPolicyDtoPolicyKindEnum,
                    ),
                  )
                  as TertiaryPublishPolicyDtoPolicyKindEnum;
          result.policyKind = valueDes;
          break;
        case r'body':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltMap, [
                      FullType(String),
                      FullType.nullable(JsonObject),
                    ]),
                  )
                  as BuiltMap<String, JsonObject?>;
          result.body.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TertiaryPublishPolicyDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TertiaryPublishPolicyDtoBuilder();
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

class TertiaryPublishPolicyDtoPolicyKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'qualification')
  static const TertiaryPublishPolicyDtoPolicyKindEnum qualification =
      _$tertiaryPublishPolicyDtoPolicyKindEnum_qualification;
  @BuiltValueEnumConst(wireName: r'programme')
  static const TertiaryPublishPolicyDtoPolicyKindEnum programme =
      _$tertiaryPublishPolicyDtoPolicyKindEnum_programme;
  @BuiltValueEnumConst(wireName: r'grading')
  static const TertiaryPublishPolicyDtoPolicyKindEnum grading =
      _$tertiaryPublishPolicyDtoPolicyKindEnum_grading;
  @BuiltValueEnumConst(wireName: r'award')
  static const TertiaryPublishPolicyDtoPolicyKindEnum award =
      _$tertiaryPublishPolicyDtoPolicyKindEnum_award;
  @BuiltValueEnumConst(wireName: r'fee')
  static const TertiaryPublishPolicyDtoPolicyKindEnum fee =
      _$tertiaryPublishPolicyDtoPolicyKindEnum_fee;
  @BuiltValueEnumConst(wireName: r'accommodation')
  static const TertiaryPublishPolicyDtoPolicyKindEnum accommodation =
      _$tertiaryPublishPolicyDtoPolicyKindEnum_accommodation;
  @BuiltValueEnumConst(wireName: r'examination')
  static const TertiaryPublishPolicyDtoPolicyKindEnum examination =
      _$tertiaryPublishPolicyDtoPolicyKindEnum_examination;
  @BuiltValueEnumConst(wireName: r'waitlist')
  static const TertiaryPublishPolicyDtoPolicyKindEnum waitlist =
      _$tertiaryPublishPolicyDtoPolicyKindEnum_waitlist;
  @BuiltValueEnumConst(wireName: r'standing')
  static const TertiaryPublishPolicyDtoPolicyKindEnum standing =
      _$tertiaryPublishPolicyDtoPolicyKindEnum_standing;
  @BuiltValueEnumConst(wireName: r'deferral')
  static const TertiaryPublishPolicyDtoPolicyKindEnum deferral =
      _$tertiaryPublishPolicyDtoPolicyKindEnum_deferral;
  @BuiltValueEnumConst(wireName: r'clearance')
  static const TertiaryPublishPolicyDtoPolicyKindEnum clearance =
      _$tertiaryPublishPolicyDtoPolicyKindEnum_clearance;
  @BuiltValueEnumConst(wireName: r'admission_number_format')
  static const TertiaryPublishPolicyDtoPolicyKindEnum admissionNumberFormat =
      _$tertiaryPublishPolicyDtoPolicyKindEnum_admissionNumberFormat;
  @BuiltValueEnumConst(wireName: r'alumni_invitation')
  static const TertiaryPublishPolicyDtoPolicyKindEnum alumniInvitation =
      _$tertiaryPublishPolicyDtoPolicyKindEnum_alumniInvitation;

  static Serializer<TertiaryPublishPolicyDtoPolicyKindEnum> get serializer =>
      _$tertiaryPublishPolicyDtoPolicyKindEnumSerializer;

  const TertiaryPublishPolicyDtoPolicyKindEnum._(String name) : super(name);

  static BuiltSet<TertiaryPublishPolicyDtoPolicyKindEnum> get values =>
      _$tertiaryPublishPolicyDtoPolicyKindEnumValues;
  static TertiaryPublishPolicyDtoPolicyKindEnum valueOf(String name) =>
      _$tertiaryPublishPolicyDtoPolicyKindEnumValueOf(name);
}
