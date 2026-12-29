//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'analytics_insight_response_dto.g.dart';

/// AnalyticsInsightResponseDto
///
/// Properties:
/// * [category]
/// * [severity]
/// * [title]
/// * [description]
/// * [affectedCount] - Dimensionless number of affected records
/// * [source_] - Set by the server: model answer, rules or no answer
@BuiltValue()
abstract class AnalyticsInsightResponseDto
    implements
        Built<AnalyticsInsightResponseDto, AnalyticsInsightResponseDtoBuilder> {
  @BuiltValueField(wireName: r'category')
  AnalyticsInsightResponseDtoCategoryEnum get category;
  // enum categoryEnum {  attendance,  academic,  finance,  };

  @BuiltValueField(wireName: r'severity')
  AnalyticsInsightResponseDtoSeverityEnum get severity;
  // enum severityEnum {  info,  warning,  critical,  };

  @BuiltValueField(wireName: r'title')
  String get title;

  @BuiltValueField(wireName: r'description')
  String get description;

  /// Dimensionless number of affected records
  @BuiltValueField(wireName: r'affectedCount')
  num get affectedCount;

  /// Set by the server: model answer, rules or no answer
  @BuiltValueField(wireName: r'source')
  AnalyticsInsightResponseDtoSource_Enum get source_;
  // enum source_Enum {  AI,  RULES,  UNAVAILABLE,  };

  AnalyticsInsightResponseDto._();

  factory AnalyticsInsightResponseDto(
          [void updates(AnalyticsInsightResponseDtoBuilder b)]) =
      _$AnalyticsInsightResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AnalyticsInsightResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AnalyticsInsightResponseDto> get serializer =>
      _$AnalyticsInsightResponseDtoSerializer();
}

class _$AnalyticsInsightResponseDtoSerializer
    implements PrimitiveSerializer<AnalyticsInsightResponseDto> {
  @override
  final Iterable<Type> types = const [
    AnalyticsInsightResponseDto,
    _$AnalyticsInsightResponseDto
  ];

  @override
  final String wireName = r'AnalyticsInsightResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AnalyticsInsightResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'category';
    yield serializers.serialize(
      object.category,
      specifiedType: const FullType(AnalyticsInsightResponseDtoCategoryEnum),
    );
    yield r'severity';
    yield serializers.serialize(
      object.severity,
      specifiedType: const FullType(AnalyticsInsightResponseDtoSeverityEnum),
    );
    yield r'title';
    yield serializers.serialize(
      object.title,
      specifiedType: const FullType(String),
    );
    yield r'description';
    yield serializers.serialize(
      object.description,
      specifiedType: const FullType(String),
    );
    yield r'affectedCount';
    yield serializers.serialize(
      object.affectedCount,
      specifiedType: const FullType(num),
    );
    yield r'source';
    yield serializers.serialize(
      object.source_,
      specifiedType: const FullType(AnalyticsInsightResponseDtoSource_Enum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AnalyticsInsightResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object,
            specifiedType: specifiedType)
        .toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required AnalyticsInsightResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'category':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(AnalyticsInsightResponseDtoCategoryEnum),
          ) as AnalyticsInsightResponseDtoCategoryEnum;
          result.category = valueDes;
          break;
        case r'severity':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(AnalyticsInsightResponseDtoSeverityEnum),
          ) as AnalyticsInsightResponseDtoSeverityEnum;
          result.severity = valueDes;
          break;
        case r'title':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.title = valueDes;
          break;
        case r'description':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.description = valueDes;
          break;
        case r'affectedCount':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.affectedCount = valueDes;
          break;
        case r'source':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(AnalyticsInsightResponseDtoSource_Enum),
          ) as AnalyticsInsightResponseDtoSource_Enum;
          result.source_ = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AnalyticsInsightResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AnalyticsInsightResponseDtoBuilder();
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

class AnalyticsInsightResponseDtoCategoryEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'attendance')
  static const AnalyticsInsightResponseDtoCategoryEnum attendance =
      _$analyticsInsightResponseDtoCategoryEnum_attendance;
  @BuiltValueEnumConst(wireName: r'academic')
  static const AnalyticsInsightResponseDtoCategoryEnum academic =
      _$analyticsInsightResponseDtoCategoryEnum_academic;
  @BuiltValueEnumConst(wireName: r'finance')
  static const AnalyticsInsightResponseDtoCategoryEnum finance =
      _$analyticsInsightResponseDtoCategoryEnum_finance;

  static Serializer<AnalyticsInsightResponseDtoCategoryEnum> get serializer =>
      _$analyticsInsightResponseDtoCategoryEnumSerializer;

  const AnalyticsInsightResponseDtoCategoryEnum._(String name) : super(name);

  static BuiltSet<AnalyticsInsightResponseDtoCategoryEnum> get values =>
      _$analyticsInsightResponseDtoCategoryEnumValues;
  static AnalyticsInsightResponseDtoCategoryEnum valueOf(String name) =>
      _$analyticsInsightResponseDtoCategoryEnumValueOf(name);
}

class AnalyticsInsightResponseDtoSeverityEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'info')
  static const AnalyticsInsightResponseDtoSeverityEnum info =
      _$analyticsInsightResponseDtoSeverityEnum_info;
  @BuiltValueEnumConst(wireName: r'warning')
  static const AnalyticsInsightResponseDtoSeverityEnum warning =
      _$analyticsInsightResponseDtoSeverityEnum_warning;
  @BuiltValueEnumConst(wireName: r'critical')
  static const AnalyticsInsightResponseDtoSeverityEnum critical =
      _$analyticsInsightResponseDtoSeverityEnum_critical;

  static Serializer<AnalyticsInsightResponseDtoSeverityEnum> get serializer =>
      _$analyticsInsightResponseDtoSeverityEnumSerializer;

  const AnalyticsInsightResponseDtoSeverityEnum._(String name) : super(name);

  static BuiltSet<AnalyticsInsightResponseDtoSeverityEnum> get values =>
      _$analyticsInsightResponseDtoSeverityEnumValues;
  static AnalyticsInsightResponseDtoSeverityEnum valueOf(String name) =>
      _$analyticsInsightResponseDtoSeverityEnumValueOf(name);
}

class AnalyticsInsightResponseDtoSource_Enum extends EnumClass {
  /// Set by the server: model answer, rules or no answer
  @BuiltValueEnumConst(wireName: r'AI')
  static const AnalyticsInsightResponseDtoSource_Enum AI =
      _$analyticsInsightResponseDtoSourceEnum_AI;

  /// Set by the server: model answer, rules or no answer
  @BuiltValueEnumConst(wireName: r'RULES')
  static const AnalyticsInsightResponseDtoSource_Enum RULES =
      _$analyticsInsightResponseDtoSourceEnum_RULES;

  /// Set by the server: model answer, rules or no answer
  @BuiltValueEnumConst(wireName: r'UNAVAILABLE')
  static const AnalyticsInsightResponseDtoSource_Enum UNAVAILABLE =
      _$analyticsInsightResponseDtoSourceEnum_UNAVAILABLE;

  static Serializer<AnalyticsInsightResponseDtoSource_Enum> get serializer =>
      _$analyticsInsightResponseDtoSourceEnumSerializer;

  const AnalyticsInsightResponseDtoSource_Enum._(String name) : super(name);

  static BuiltSet<AnalyticsInsightResponseDtoSource_Enum> get values =>
      _$analyticsInsightResponseDtoSourceEnumValues;
  static AnalyticsInsightResponseDtoSource_Enum valueOf(String name) =>
      _$analyticsInsightResponseDtoSourceEnumValueOf(name);
}
