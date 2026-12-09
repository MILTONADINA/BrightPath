//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_mentorship_report_measure_response_dto.g.dart';

/// AlumniMentorshipReportMeasureResponseDto
///
/// Properties:
/// * [kind]
/// * [status]
/// * [observed]
/// * [denominator]
/// * [missing]
/// * [completeness] - observed / denominator (0 when the denominator is 0)
@BuiltValue()
abstract class AlumniMentorshipReportMeasureResponseDto
    implements
        Built<
          AlumniMentorshipReportMeasureResponseDto,
          AlumniMentorshipReportMeasureResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'kind')
  AlumniMentorshipReportMeasureResponseDtoKindEnum get kind;
  // enum kindEnum {  CONNECTION,  MEETING,  FEEDBACK,  OUTCOME,  };

  @BuiltValueField(wireName: r'status')
  AlumniMentorshipReportMeasureResponseDtoStatusEnum get status;
  // enum statusEnum {  NOT_COLLECTED,  SUPPRESSED,  COLLECTED,  };

  @BuiltValueField(wireName: r'observed')
  int? get observed;

  @BuiltValueField(wireName: r'denominator')
  int? get denominator;

  @BuiltValueField(wireName: r'missing')
  int? get missing;

  /// observed / denominator (0 when the denominator is 0)
  @BuiltValueField(wireName: r'completeness')
  num? get completeness;

  AlumniMentorshipReportMeasureResponseDto._();

  factory AlumniMentorshipReportMeasureResponseDto([
    void updates(AlumniMentorshipReportMeasureResponseDtoBuilder b),
  ]) = _$AlumniMentorshipReportMeasureResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniMentorshipReportMeasureResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniMentorshipReportMeasureResponseDto> get serializer =>
      _$AlumniMentorshipReportMeasureResponseDtoSerializer();
}

class _$AlumniMentorshipReportMeasureResponseDtoSerializer
    implements PrimitiveSerializer<AlumniMentorshipReportMeasureResponseDto> {
  @override
  final Iterable<Type> types = const [
    AlumniMentorshipReportMeasureResponseDto,
    _$AlumniMentorshipReportMeasureResponseDto,
  ];

  @override
  final String wireName = r'AlumniMentorshipReportMeasureResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniMentorshipReportMeasureResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'kind';
    yield serializers.serialize(
      object.kind,
      specifiedType: const FullType(
        AlumniMentorshipReportMeasureResponseDtoKindEnum,
      ),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(
        AlumniMentorshipReportMeasureResponseDtoStatusEnum,
      ),
    );
    if (object.observed != null) {
      yield r'observed';
      yield serializers.serialize(
        object.observed,
        specifiedType: const FullType(int),
      );
    }
    if (object.denominator != null) {
      yield r'denominator';
      yield serializers.serialize(
        object.denominator,
        specifiedType: const FullType(int),
      );
    }
    if (object.missing != null) {
      yield r'missing';
      yield serializers.serialize(
        object.missing,
        specifiedType: const FullType(int),
      );
    }
    if (object.completeness != null) {
      yield r'completeness';
      yield serializers.serialize(
        object.completeness,
        specifiedType: const FullType(num),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniMentorshipReportMeasureResponseDto object, {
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
    required AlumniMentorshipReportMeasureResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AlumniMentorshipReportMeasureResponseDtoKindEnum,
                    ),
                  )
                  as AlumniMentorshipReportMeasureResponseDtoKindEnum;
          result.kind = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AlumniMentorshipReportMeasureResponseDtoStatusEnum,
                    ),
                  )
                  as AlumniMentorshipReportMeasureResponseDtoStatusEnum;
          result.status = valueDes;
          break;
        case r'observed':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.observed = valueDes;
          break;
        case r'denominator':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.denominator = valueDes;
          break;
        case r'missing':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.missing = valueDes;
          break;
        case r'completeness':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.completeness = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniMentorshipReportMeasureResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniMentorshipReportMeasureResponseDtoBuilder();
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

class AlumniMentorshipReportMeasureResponseDtoKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'CONNECTION')
  static const AlumniMentorshipReportMeasureResponseDtoKindEnum CONNECTION =
      _$alumniMentorshipReportMeasureResponseDtoKindEnum_CONNECTION;
  @BuiltValueEnumConst(wireName: r'MEETING')
  static const AlumniMentorshipReportMeasureResponseDtoKindEnum MEETING =
      _$alumniMentorshipReportMeasureResponseDtoKindEnum_MEETING;
  @BuiltValueEnumConst(wireName: r'FEEDBACK')
  static const AlumniMentorshipReportMeasureResponseDtoKindEnum FEEDBACK =
      _$alumniMentorshipReportMeasureResponseDtoKindEnum_FEEDBACK;
  @BuiltValueEnumConst(wireName: r'OUTCOME')
  static const AlumniMentorshipReportMeasureResponseDtoKindEnum OUTCOME =
      _$alumniMentorshipReportMeasureResponseDtoKindEnum_OUTCOME;

  static Serializer<AlumniMentorshipReportMeasureResponseDtoKindEnum>
  get serializer =>
      _$alumniMentorshipReportMeasureResponseDtoKindEnumSerializer;

  const AlumniMentorshipReportMeasureResponseDtoKindEnum._(String name)
    : super(name);

  static BuiltSet<AlumniMentorshipReportMeasureResponseDtoKindEnum>
  get values => _$alumniMentorshipReportMeasureResponseDtoKindEnumValues;
  static AlumniMentorshipReportMeasureResponseDtoKindEnum valueOf(
    String name,
  ) => _$alumniMentorshipReportMeasureResponseDtoKindEnumValueOf(name);
}

class AlumniMentorshipReportMeasureResponseDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'NOT_COLLECTED')
  static const AlumniMentorshipReportMeasureResponseDtoStatusEnum
  NOT_COLLECTED =
      _$alumniMentorshipReportMeasureResponseDtoStatusEnum_NOT_COLLECTED;
  @BuiltValueEnumConst(wireName: r'SUPPRESSED')
  static const AlumniMentorshipReportMeasureResponseDtoStatusEnum SUPPRESSED =
      _$alumniMentorshipReportMeasureResponseDtoStatusEnum_SUPPRESSED;
  @BuiltValueEnumConst(wireName: r'COLLECTED')
  static const AlumniMentorshipReportMeasureResponseDtoStatusEnum COLLECTED =
      _$alumniMentorshipReportMeasureResponseDtoStatusEnum_COLLECTED;

  static Serializer<AlumniMentorshipReportMeasureResponseDtoStatusEnum>
  get serializer =>
      _$alumniMentorshipReportMeasureResponseDtoStatusEnumSerializer;

  const AlumniMentorshipReportMeasureResponseDtoStatusEnum._(String name)
    : super(name);

  static BuiltSet<AlumniMentorshipReportMeasureResponseDtoStatusEnum>
  get values => _$alumniMentorshipReportMeasureResponseDtoStatusEnumValues;
  static AlumniMentorshipReportMeasureResponseDtoStatusEnum valueOf(
    String name,
  ) => _$alumniMentorshipReportMeasureResponseDtoStatusEnumValueOf(name);
}
