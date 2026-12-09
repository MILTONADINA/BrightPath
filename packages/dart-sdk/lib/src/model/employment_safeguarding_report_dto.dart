//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'employment_safeguarding_report_dto.g.dart';

/// EmploymentSafeguardingReportDto
///
/// Properties:
/// * [intentId] - Client-generated intent id; a replay returns the same report
/// * [summaryShort] - Short summary for the safeguarding lead; no third-party identifiers beyond need
/// * [urgency]
@BuiltValue()
abstract class EmploymentSafeguardingReportDto
    implements
        Built<
          EmploymentSafeguardingReportDto,
          EmploymentSafeguardingReportDtoBuilder
        > {
  /// Client-generated intent id; a replay returns the same report
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Short summary for the safeguarding lead; no third-party identifiers beyond need
  @BuiltValueField(wireName: r'summary_short')
  String get summaryShort;

  @BuiltValueField(wireName: r'urgency')
  EmploymentSafeguardingReportDtoUrgencyEnum get urgency;
  // enum urgencyEnum {  routine,  urgent,  };

  EmploymentSafeguardingReportDto._();

  factory EmploymentSafeguardingReportDto([
    void updates(EmploymentSafeguardingReportDtoBuilder b),
  ]) = _$EmploymentSafeguardingReportDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(EmploymentSafeguardingReportDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<EmploymentSafeguardingReportDto> get serializer =>
      _$EmploymentSafeguardingReportDtoSerializer();
}

class _$EmploymentSafeguardingReportDtoSerializer
    implements PrimitiveSerializer<EmploymentSafeguardingReportDto> {
  @override
  final Iterable<Type> types = const [
    EmploymentSafeguardingReportDto,
    _$EmploymentSafeguardingReportDto,
  ];

  @override
  final String wireName = r'EmploymentSafeguardingReportDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    EmploymentSafeguardingReportDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'summary_short';
    yield serializers.serialize(
      object.summaryShort,
      specifiedType: const FullType(String),
    );
    yield r'urgency';
    yield serializers.serialize(
      object.urgency,
      specifiedType: const FullType(EmploymentSafeguardingReportDtoUrgencyEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    EmploymentSafeguardingReportDto object, {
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
    required EmploymentSafeguardingReportDtoBuilder result,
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
        case r'summary_short':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.summaryShort = valueDes;
          break;
        case r'urgency':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      EmploymentSafeguardingReportDtoUrgencyEnum,
                    ),
                  )
                  as EmploymentSafeguardingReportDtoUrgencyEnum;
          result.urgency = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  EmploymentSafeguardingReportDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = EmploymentSafeguardingReportDtoBuilder();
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

class EmploymentSafeguardingReportDtoUrgencyEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'routine')
  static const EmploymentSafeguardingReportDtoUrgencyEnum routine =
      _$employmentSafeguardingReportDtoUrgencyEnum_routine;
  @BuiltValueEnumConst(wireName: r'urgent')
  static const EmploymentSafeguardingReportDtoUrgencyEnum urgent =
      _$employmentSafeguardingReportDtoUrgencyEnum_urgent;

  static Serializer<EmploymentSafeguardingReportDtoUrgencyEnum>
  get serializer => _$employmentSafeguardingReportDtoUrgencyEnumSerializer;

  const EmploymentSafeguardingReportDtoUrgencyEnum._(String name) : super(name);

  static BuiltSet<EmploymentSafeguardingReportDtoUrgencyEnum> get values =>
      _$employmentSafeguardingReportDtoUrgencyEnumValues;
  static EmploymentSafeguardingReportDtoUrgencyEnum valueOf(String name) =>
      _$employmentSafeguardingReportDtoUrgencyEnumValueOf(name);
}
