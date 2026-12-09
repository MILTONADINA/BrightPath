//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'clinical_encounter_content_dto.g.dart';

/// ClinicalEncounterContentDto
///
/// Properties:
/// * [complaint] - null means \"not recorded\" and must be shown as unknown, never as none (FR-012).
/// * [diagnosis] - null means \"not recorded\" and must be shown as unknown, never as none (FR-012).
/// * [treatment] - null means \"not recorded\" and must be shown as unknown, never as none (FR-012).
/// * [prescription] - null means \"not recorded\" and must be shown as unknown, never as none (FR-012).
/// * [temperature] - null means \"not recorded\" and must be shown as unknown, never as none (FR-012).
/// * [bloodPressure] - null means \"not recorded\" and must be shown as unknown, never as none (FR-012).
/// * [weight] - null means \"not recorded\" and must be shown as unknown, never as none (FR-012).
/// * [referredTo] - null means \"not recorded\" and must be shown as unknown, never as none (FR-012).
/// * [notes] - null means \"not recorded\" and must be shown as unknown, never as none (FR-012).
@BuiltValue()
abstract class ClinicalEncounterContentDto
    implements
        Built<ClinicalEncounterContentDto, ClinicalEncounterContentDtoBuilder> {
  /// null means \"not recorded\" and must be shown as unknown, never as none (FR-012).
  @BuiltValueField(wireName: r'complaint')
  String? get complaint;

  /// null means \"not recorded\" and must be shown as unknown, never as none (FR-012).
  @BuiltValueField(wireName: r'diagnosis')
  String? get diagnosis;

  /// null means \"not recorded\" and must be shown as unknown, never as none (FR-012).
  @BuiltValueField(wireName: r'treatment')
  String? get treatment;

  /// null means \"not recorded\" and must be shown as unknown, never as none (FR-012).
  @BuiltValueField(wireName: r'prescription')
  String? get prescription;

  /// null means \"not recorded\" and must be shown as unknown, never as none (FR-012).
  @BuiltValueField(wireName: r'temperature')
  num? get temperature;

  /// null means \"not recorded\" and must be shown as unknown, never as none (FR-012).
  @BuiltValueField(wireName: r'blood_pressure')
  String? get bloodPressure;

  /// null means \"not recorded\" and must be shown as unknown, never as none (FR-012).
  @BuiltValueField(wireName: r'weight')
  num? get weight;

  /// null means \"not recorded\" and must be shown as unknown, never as none (FR-012).
  @BuiltValueField(wireName: r'referred_to')
  String? get referredTo;

  /// null means \"not recorded\" and must be shown as unknown, never as none (FR-012).
  @BuiltValueField(wireName: r'notes')
  String? get notes;

  ClinicalEncounterContentDto._();

  factory ClinicalEncounterContentDto([
    void updates(ClinicalEncounterContentDtoBuilder b),
  ]) = _$ClinicalEncounterContentDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ClinicalEncounterContentDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ClinicalEncounterContentDto> get serializer =>
      _$ClinicalEncounterContentDtoSerializer();
}

class _$ClinicalEncounterContentDtoSerializer
    implements PrimitiveSerializer<ClinicalEncounterContentDto> {
  @override
  final Iterable<Type> types = const [
    ClinicalEncounterContentDto,
    _$ClinicalEncounterContentDto,
  ];

  @override
  final String wireName = r'ClinicalEncounterContentDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ClinicalEncounterContentDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'complaint';
    yield object.complaint == null
        ? null
        : serializers.serialize(
            object.complaint,
            specifiedType: const FullType.nullable(String),
          );
    yield r'diagnosis';
    yield object.diagnosis == null
        ? null
        : serializers.serialize(
            object.diagnosis,
            specifiedType: const FullType.nullable(String),
          );
    yield r'treatment';
    yield object.treatment == null
        ? null
        : serializers.serialize(
            object.treatment,
            specifiedType: const FullType.nullable(String),
          );
    yield r'prescription';
    yield object.prescription == null
        ? null
        : serializers.serialize(
            object.prescription,
            specifiedType: const FullType.nullable(String),
          );
    yield r'temperature';
    yield object.temperature == null
        ? null
        : serializers.serialize(
            object.temperature,
            specifiedType: const FullType.nullable(num),
          );
    yield r'blood_pressure';
    yield object.bloodPressure == null
        ? null
        : serializers.serialize(
            object.bloodPressure,
            specifiedType: const FullType.nullable(String),
          );
    yield r'weight';
    yield object.weight == null
        ? null
        : serializers.serialize(
            object.weight,
            specifiedType: const FullType.nullable(num),
          );
    yield r'referred_to';
    yield object.referredTo == null
        ? null
        : serializers.serialize(
            object.referredTo,
            specifiedType: const FullType.nullable(String),
          );
    yield r'notes';
    yield object.notes == null
        ? null
        : serializers.serialize(
            object.notes,
            specifiedType: const FullType.nullable(String),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    ClinicalEncounterContentDto object, {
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
    required ClinicalEncounterContentDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'complaint':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.complaint = valueDes;
          break;
        case r'diagnosis':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.diagnosis = valueDes;
          break;
        case r'treatment':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.treatment = valueDes;
          break;
        case r'prescription':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.prescription = valueDes;
          break;
        case r'temperature':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(num),
                  )
                  as num?;
          if (valueDes == null) continue;
          result.temperature = valueDes;
          break;
        case r'blood_pressure':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.bloodPressure = valueDes;
          break;
        case r'weight':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(num),
                  )
                  as num?;
          if (valueDes == null) continue;
          result.weight = valueDes;
          break;
        case r'referred_to':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.referredTo = valueDes;
          break;
        case r'notes':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.notes = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ClinicalEncounterContentDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ClinicalEncounterContentDtoBuilder();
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
