//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'admissions_evidence_verification_view_dto.g.dart';

/// AdmissionsEvidenceVerificationViewDto
///
/// Properties:
/// * [id]
/// * [evidenceItemId]
/// * [verificationVersion]
/// * [verificationState]
/// * [intentId]
/// * [createdAt]
@BuiltValue()
abstract class AdmissionsEvidenceVerificationViewDto
    implements
        Built<
          AdmissionsEvidenceVerificationViewDto,
          AdmissionsEvidenceVerificationViewDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'evidence_item_id')
  String get evidenceItemId;

  @BuiltValueField(wireName: r'verification_version')
  num get verificationVersion;

  @BuiltValueField(wireName: r'verification_state')
  AdmissionsEvidenceVerificationViewDtoVerificationStateEnum
  get verificationState;
  // enum verificationStateEnum {  VERIFIED,  NOT_VERIFIED,  };

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  AdmissionsEvidenceVerificationViewDto._();

  factory AdmissionsEvidenceVerificationViewDto([
    void updates(AdmissionsEvidenceVerificationViewDtoBuilder b),
  ]) = _$AdmissionsEvidenceVerificationViewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AdmissionsEvidenceVerificationViewDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AdmissionsEvidenceVerificationViewDto> get serializer =>
      _$AdmissionsEvidenceVerificationViewDtoSerializer();
}

class _$AdmissionsEvidenceVerificationViewDtoSerializer
    implements PrimitiveSerializer<AdmissionsEvidenceVerificationViewDto> {
  @override
  final Iterable<Type> types = const [
    AdmissionsEvidenceVerificationViewDto,
    _$AdmissionsEvidenceVerificationViewDto,
  ];

  @override
  final String wireName = r'AdmissionsEvidenceVerificationViewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AdmissionsEvidenceVerificationViewDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'evidence_item_id';
    yield serializers.serialize(
      object.evidenceItemId,
      specifiedType: const FullType(String),
    );
    yield r'verification_version';
    yield serializers.serialize(
      object.verificationVersion,
      specifiedType: const FullType(num),
    );
    yield r'verification_state';
    yield serializers.serialize(
      object.verificationState,
      specifiedType: const FullType(
        AdmissionsEvidenceVerificationViewDtoVerificationStateEnum,
      ),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AdmissionsEvidenceVerificationViewDto object, {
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
    required AdmissionsEvidenceVerificationViewDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
          break;
        case r'evidence_item_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.evidenceItemId = valueDes;
          break;
        case r'verification_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.verificationVersion = valueDes;
          break;
        case r'verification_state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AdmissionsEvidenceVerificationViewDtoVerificationStateEnum,
                    ),
                  )
                  as AdmissionsEvidenceVerificationViewDtoVerificationStateEnum;
          result.verificationState = valueDes;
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
        case r'created_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.createdAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AdmissionsEvidenceVerificationViewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AdmissionsEvidenceVerificationViewDtoBuilder();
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

class AdmissionsEvidenceVerificationViewDtoVerificationStateEnum
    extends EnumClass {
  @BuiltValueEnumConst(wireName: r'VERIFIED')
  static const AdmissionsEvidenceVerificationViewDtoVerificationStateEnum
  VERIFIED =
      _$admissionsEvidenceVerificationViewDtoVerificationStateEnum_VERIFIED;
  @BuiltValueEnumConst(wireName: r'NOT_VERIFIED')
  static const AdmissionsEvidenceVerificationViewDtoVerificationStateEnum
  NOT_VERIFIED =
      _$admissionsEvidenceVerificationViewDtoVerificationStateEnum_NOT_VERIFIED;

  static Serializer<AdmissionsEvidenceVerificationViewDtoVerificationStateEnum>
  get serializer =>
      _$admissionsEvidenceVerificationViewDtoVerificationStateEnumSerializer;

  const AdmissionsEvidenceVerificationViewDtoVerificationStateEnum._(
    String name,
  ) : super(name);

  static BuiltSet<AdmissionsEvidenceVerificationViewDtoVerificationStateEnum>
  get values =>
      _$admissionsEvidenceVerificationViewDtoVerificationStateEnumValues;
  static AdmissionsEvidenceVerificationViewDtoVerificationStateEnum valueOf(
    String name,
  ) =>
      _$admissionsEvidenceVerificationViewDtoVerificationStateEnumValueOf(name);
}
