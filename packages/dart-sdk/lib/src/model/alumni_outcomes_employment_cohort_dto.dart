//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_outcomes_employment_cohort_dto.g.dart';

/// AlumniOutcomesEmploymentCohortDto
///
/// Properties:
/// * [id]
/// * [purpose]
/// * [periodStart]
/// * [periodEnd]
/// * [provenanceRef]
/// * [selectionBiasNote]
/// * [memberDigest]
@BuiltValue()
abstract class AlumniOutcomesEmploymentCohortDto
    implements
        Built<
          AlumniOutcomesEmploymentCohortDto,
          AlumniOutcomesEmploymentCohortDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'purpose')
  String get purpose;

  @BuiltValueField(wireName: r'period_start')
  DateTime get periodStart;

  @BuiltValueField(wireName: r'period_end')
  DateTime get periodEnd;

  @BuiltValueField(wireName: r'provenance_ref')
  String get provenanceRef;

  @BuiltValueField(wireName: r'selection_bias_note')
  String get selectionBiasNote;

  @BuiltValueField(wireName: r'member_digest')
  String get memberDigest;

  AlumniOutcomesEmploymentCohortDto._();

  factory AlumniOutcomesEmploymentCohortDto([
    void updates(AlumniOutcomesEmploymentCohortDtoBuilder b),
  ]) = _$AlumniOutcomesEmploymentCohortDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniOutcomesEmploymentCohortDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniOutcomesEmploymentCohortDto> get serializer =>
      _$AlumniOutcomesEmploymentCohortDtoSerializer();
}

class _$AlumniOutcomesEmploymentCohortDtoSerializer
    implements PrimitiveSerializer<AlumniOutcomesEmploymentCohortDto> {
  @override
  final Iterable<Type> types = const [
    AlumniOutcomesEmploymentCohortDto,
    _$AlumniOutcomesEmploymentCohortDto,
  ];

  @override
  final String wireName = r'AlumniOutcomesEmploymentCohortDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniOutcomesEmploymentCohortDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'purpose';
    yield serializers.serialize(
      object.purpose,
      specifiedType: const FullType(String),
    );
    yield r'period_start';
    yield serializers.serialize(
      object.periodStart,
      specifiedType: const FullType(DateTime),
    );
    yield r'period_end';
    yield serializers.serialize(
      object.periodEnd,
      specifiedType: const FullType(DateTime),
    );
    yield r'provenance_ref';
    yield serializers.serialize(
      object.provenanceRef,
      specifiedType: const FullType(String),
    );
    yield r'selection_bias_note';
    yield serializers.serialize(
      object.selectionBiasNote,
      specifiedType: const FullType(String),
    );
    yield r'member_digest';
    yield serializers.serialize(
      object.memberDigest,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniOutcomesEmploymentCohortDto object, {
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
    required AlumniOutcomesEmploymentCohortDtoBuilder result,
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
        case r'purpose':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.purpose = valueDes;
          break;
        case r'period_start':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.periodStart = valueDes;
          break;
        case r'period_end':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.periodEnd = valueDes;
          break;
        case r'provenance_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.provenanceRef = valueDes;
          break;
        case r'selection_bias_note':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.selectionBiasNote = valueDes;
          break;
        case r'member_digest':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.memberDigest = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniOutcomesEmploymentCohortDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniOutcomesEmploymentCohortDtoBuilder();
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
