//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'control_admission_response_dto.g.dart';

/// ControlAdmissionResponseDto
///
/// Properties:
/// * [outcome] - ADMITTED: the verified manifest was written; REPLAYED: this intent already produced that effect; INDETERMINATE: a commit may have happened and could not be proven, so resolve it by intent.
/// * [manifestDigest] - ADMITTED and REPLAYED: digest of the admitted manifest.
/// * [receiptDigest] - ADMITTED: digest of the verified receipt stored with the manifest.
/// * [effectId] - REPLAYED: effect id of the original admission audit row.
/// * [intentId] - INDETERMINATE: the intent to resolve through GET intents/:intentId.
/// * [evidenceDigest] - INDETERMINATE from the durable effect store: digest of the exact document whose commit could not be proven. Not produced by this operation today; declared so the allow-list already covers the typed uncertain outcome.
@BuiltValue()
abstract class ControlAdmissionResponseDto
    implements
        Built<ControlAdmissionResponseDto, ControlAdmissionResponseDtoBuilder> {
  /// ADMITTED: the verified manifest was written; REPLAYED: this intent already produced that effect; INDETERMINATE: a commit may have happened and could not be proven, so resolve it by intent.
  @BuiltValueField(wireName: r'outcome')
  ControlAdmissionResponseDtoOutcomeEnum get outcome;
  // enum outcomeEnum {  ADMITTED,  REPLAYED,  INDETERMINATE,  };

  /// ADMITTED and REPLAYED: digest of the admitted manifest.
  @BuiltValueField(wireName: r'manifest_digest')
  String? get manifestDigest;

  /// ADMITTED: digest of the verified receipt stored with the manifest.
  @BuiltValueField(wireName: r'receipt_digest')
  String? get receiptDigest;

  /// REPLAYED: effect id of the original admission audit row.
  @BuiltValueField(wireName: r'effect_id')
  String? get effectId;

  /// INDETERMINATE: the intent to resolve through GET intents/:intentId.
  @BuiltValueField(wireName: r'intent_id')
  String? get intentId;

  /// INDETERMINATE from the durable effect store: digest of the exact document whose commit could not be proven. Not produced by this operation today; declared so the allow-list already covers the typed uncertain outcome.
  @BuiltValueField(wireName: r'evidence_digest')
  String? get evidenceDigest;

  ControlAdmissionResponseDto._();

  factory ControlAdmissionResponseDto([
    void updates(ControlAdmissionResponseDtoBuilder b),
  ]) = _$ControlAdmissionResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ControlAdmissionResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ControlAdmissionResponseDto> get serializer =>
      _$ControlAdmissionResponseDtoSerializer();
}

class _$ControlAdmissionResponseDtoSerializer
    implements PrimitiveSerializer<ControlAdmissionResponseDto> {
  @override
  final Iterable<Type> types = const [
    ControlAdmissionResponseDto,
    _$ControlAdmissionResponseDto,
  ];

  @override
  final String wireName = r'ControlAdmissionResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ControlAdmissionResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'outcome';
    yield serializers.serialize(
      object.outcome,
      specifiedType: const FullType(ControlAdmissionResponseDtoOutcomeEnum),
    );
    if (object.manifestDigest != null) {
      yield r'manifest_digest';
      yield serializers.serialize(
        object.manifestDigest,
        specifiedType: const FullType(String),
      );
    }
    if (object.receiptDigest != null) {
      yield r'receipt_digest';
      yield serializers.serialize(
        object.receiptDigest,
        specifiedType: const FullType(String),
      );
    }
    if (object.effectId != null) {
      yield r'effect_id';
      yield serializers.serialize(
        object.effectId,
        specifiedType: const FullType(String),
      );
    }
    if (object.intentId != null) {
      yield r'intent_id';
      yield serializers.serialize(
        object.intentId,
        specifiedType: const FullType(String),
      );
    }
    if (object.evidenceDigest != null) {
      yield r'evidence_digest';
      yield serializers.serialize(
        object.evidenceDigest,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    ControlAdmissionResponseDto object, {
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
    required ControlAdmissionResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'outcome':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      ControlAdmissionResponseDtoOutcomeEnum,
                    ),
                  )
                  as ControlAdmissionResponseDtoOutcomeEnum;
          result.outcome = valueDes;
          break;
        case r'manifest_digest':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.manifestDigest = valueDes;
          break;
        case r'receipt_digest':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.receiptDigest = valueDes;
          break;
        case r'effect_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.effectId = valueDes;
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
        case r'evidence_digest':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.evidenceDigest = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ControlAdmissionResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ControlAdmissionResponseDtoBuilder();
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

class ControlAdmissionResponseDtoOutcomeEnum extends EnumClass {
  /// ADMITTED: the verified manifest was written; REPLAYED: this intent already produced that effect; INDETERMINATE: a commit may have happened and could not be proven, so resolve it by intent.
  @BuiltValueEnumConst(wireName: r'ADMITTED')
  static const ControlAdmissionResponseDtoOutcomeEnum ADMITTED =
      _$controlAdmissionResponseDtoOutcomeEnum_ADMITTED;

  /// ADMITTED: the verified manifest was written; REPLAYED: this intent already produced that effect; INDETERMINATE: a commit may have happened and could not be proven, so resolve it by intent.
  @BuiltValueEnumConst(wireName: r'REPLAYED')
  static const ControlAdmissionResponseDtoOutcomeEnum REPLAYED =
      _$controlAdmissionResponseDtoOutcomeEnum_REPLAYED;

  /// ADMITTED: the verified manifest was written; REPLAYED: this intent already produced that effect; INDETERMINATE: a commit may have happened and could not be proven, so resolve it by intent.
  @BuiltValueEnumConst(wireName: r'INDETERMINATE')
  static const ControlAdmissionResponseDtoOutcomeEnum INDETERMINATE =
      _$controlAdmissionResponseDtoOutcomeEnum_INDETERMINATE;

  static Serializer<ControlAdmissionResponseDtoOutcomeEnum> get serializer =>
      _$controlAdmissionResponseDtoOutcomeEnumSerializer;

  const ControlAdmissionResponseDtoOutcomeEnum._(String name) : super(name);

  static BuiltSet<ControlAdmissionResponseDtoOutcomeEnum> get values =>
      _$controlAdmissionResponseDtoOutcomeEnumValues;
  static ControlAdmissionResponseDtoOutcomeEnum valueOf(String name) =>
      _$controlAdmissionResponseDtoOutcomeEnumValueOf(name);
}
