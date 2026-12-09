//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'publish_plan_obligations_dto.g.dart';

/// PublishPlanObligationsDto
///
/// Properties:
/// * [intentId] - Client intent identity; a retry with the same value replays the stored version
/// * [version] - Next obligations version (current + 1)
/// * [durationDays] - Approved placement duration in days
/// * [attendanceMinPercent] - Minimum attendance percentage
/// * [logFrequencyDays] - Log-entry frequency in days
/// * [minEvidenceItems] - Minimum verified evidence items per log period
/// * [evidenceObligations] - Further evidence obligations, as plan-owned text
@BuiltValue()
abstract class PublishPlanObligationsDto
    implements
        Built<PublishPlanObligationsDto, PublishPlanObligationsDtoBuilder> {
  /// Client intent identity; a retry with the same value replays the stored version
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Next obligations version (current + 1)
  @BuiltValueField(wireName: r'version')
  num get version;

  /// Approved placement duration in days
  @BuiltValueField(wireName: r'duration_days')
  num get durationDays;

  /// Minimum attendance percentage
  @BuiltValueField(wireName: r'attendance_min_percent')
  num get attendanceMinPercent;

  /// Log-entry frequency in days
  @BuiltValueField(wireName: r'log_frequency_days')
  num get logFrequencyDays;

  /// Minimum verified evidence items per log period
  @BuiltValueField(wireName: r'min_evidence_items')
  num get minEvidenceItems;

  /// Further evidence obligations, as plan-owned text
  @BuiltValueField(wireName: r'evidence_obligations')
  BuiltList<String> get evidenceObligations;

  PublishPlanObligationsDto._();

  factory PublishPlanObligationsDto([
    void updates(PublishPlanObligationsDtoBuilder b),
  ]) = _$PublishPlanObligationsDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PublishPlanObligationsDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PublishPlanObligationsDto> get serializer =>
      _$PublishPlanObligationsDtoSerializer();
}

class _$PublishPlanObligationsDtoSerializer
    implements PrimitiveSerializer<PublishPlanObligationsDto> {
  @override
  final Iterable<Type> types = const [
    PublishPlanObligationsDto,
    _$PublishPlanObligationsDto,
  ];

  @override
  final String wireName = r'PublishPlanObligationsDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PublishPlanObligationsDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(num),
    );
    yield r'duration_days';
    yield serializers.serialize(
      object.durationDays,
      specifiedType: const FullType(num),
    );
    yield r'attendance_min_percent';
    yield serializers.serialize(
      object.attendanceMinPercent,
      specifiedType: const FullType(num),
    );
    yield r'log_frequency_days';
    yield serializers.serialize(
      object.logFrequencyDays,
      specifiedType: const FullType(num),
    );
    yield r'min_evidence_items';
    yield serializers.serialize(
      object.minEvidenceItems,
      specifiedType: const FullType(num),
    );
    yield r'evidence_obligations';
    yield serializers.serialize(
      object.evidenceObligations,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PublishPlanObligationsDto object, {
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
    required PublishPlanObligationsDtoBuilder result,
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
        case r'version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.version = valueDes;
          break;
        case r'duration_days':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.durationDays = valueDes;
          break;
        case r'attendance_min_percent':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.attendanceMinPercent = valueDes;
          break;
        case r'log_frequency_days':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.logFrequencyDays = valueDes;
          break;
        case r'min_evidence_items':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.minEvidenceItems = valueDes;
          break;
        case r'evidence_obligations':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.evidenceObligations.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PublishPlanObligationsDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PublishPlanObligationsDtoBuilder();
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
