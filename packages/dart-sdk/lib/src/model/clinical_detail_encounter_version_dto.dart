//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'clinical_detail_encounter_version_dto.g.dart';

/// ClinicalDetailEncounterVersionDto
///
/// Properties:
/// * [versionNo]
/// * [baseVersionNo] - The version this one corrected; null for version 1
/// * [recordedBy] - The attributable author
/// * [recordedAt]
/// * [reason] - Clinician-entered correction reason, or ENCOUNTER_CREATED for version 1
@BuiltValue()
abstract class ClinicalDetailEncounterVersionDto
    implements
        Built<
          ClinicalDetailEncounterVersionDto,
          ClinicalDetailEncounterVersionDtoBuilder
        > {
  @BuiltValueField(wireName: r'version_no')
  num get versionNo;

  /// The version this one corrected; null for version 1
  @BuiltValueField(wireName: r'base_version_no')
  num? get baseVersionNo;

  /// The attributable author
  @BuiltValueField(wireName: r'recorded_by')
  String get recordedBy;

  @BuiltValueField(wireName: r'recorded_at')
  DateTime get recordedAt;

  /// Clinician-entered correction reason, or ENCOUNTER_CREATED for version 1
  @BuiltValueField(wireName: r'reason')
  String get reason;

  ClinicalDetailEncounterVersionDto._();

  factory ClinicalDetailEncounterVersionDto([
    void updates(ClinicalDetailEncounterVersionDtoBuilder b),
  ]) = _$ClinicalDetailEncounterVersionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ClinicalDetailEncounterVersionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ClinicalDetailEncounterVersionDto> get serializer =>
      _$ClinicalDetailEncounterVersionDtoSerializer();
}

class _$ClinicalDetailEncounterVersionDtoSerializer
    implements PrimitiveSerializer<ClinicalDetailEncounterVersionDto> {
  @override
  final Iterable<Type> types = const [
    ClinicalDetailEncounterVersionDto,
    _$ClinicalDetailEncounterVersionDto,
  ];

  @override
  final String wireName = r'ClinicalDetailEncounterVersionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ClinicalDetailEncounterVersionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'version_no';
    yield serializers.serialize(
      object.versionNo,
      specifiedType: const FullType(num),
    );
    yield r'base_version_no';
    yield object.baseVersionNo == null
        ? null
        : serializers.serialize(
            object.baseVersionNo,
            specifiedType: const FullType.nullable(num),
          );
    yield r'recorded_by';
    yield serializers.serialize(
      object.recordedBy,
      specifiedType: const FullType(String),
    );
    yield r'recorded_at';
    yield serializers.serialize(
      object.recordedAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ClinicalDetailEncounterVersionDto object, {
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
    required ClinicalDetailEncounterVersionDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'version_no':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.versionNo = valueDes;
          break;
        case r'base_version_no':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(num),
                  )
                  as num?;
          if (valueDes == null) continue;
          result.baseVersionNo = valueDes;
          break;
        case r'recorded_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.recordedBy = valueDes;
          break;
        case r'recorded_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.recordedAt = valueDes;
          break;
        case r'reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reason = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ClinicalDetailEncounterVersionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ClinicalDetailEncounterVersionDtoBuilder();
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
