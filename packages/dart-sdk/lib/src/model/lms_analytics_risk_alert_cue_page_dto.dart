//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/lms_analytics_risk_alert_cue_row_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/lms_analytics_risk_alert_cue_page_meta_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_analytics_risk_alert_cue_page_dto.g.dart';

/// LmsAnalyticsRiskAlertCuePageDto
///
/// Properties:
/// * [data]
/// * [meta]
@BuiltValue()
abstract class LmsAnalyticsRiskAlertCuePageDto
    implements
        Built<
          LmsAnalyticsRiskAlertCuePageDto,
          LmsAnalyticsRiskAlertCuePageDtoBuilder
        > {
  @BuiltValueField(wireName: r'data')
  BuiltList<LmsAnalyticsRiskAlertCueRowDto> get data;

  @BuiltValueField(wireName: r'meta')
  LmsAnalyticsRiskAlertCuePageMetaDto get meta;

  LmsAnalyticsRiskAlertCuePageDto._();

  factory LmsAnalyticsRiskAlertCuePageDto([
    void updates(LmsAnalyticsRiskAlertCuePageDtoBuilder b),
  ]) = _$LmsAnalyticsRiskAlertCuePageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsAnalyticsRiskAlertCuePageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsAnalyticsRiskAlertCuePageDto> get serializer =>
      _$LmsAnalyticsRiskAlertCuePageDtoSerializer();
}

class _$LmsAnalyticsRiskAlertCuePageDtoSerializer
    implements PrimitiveSerializer<LmsAnalyticsRiskAlertCuePageDto> {
  @override
  final Iterable<Type> types = const [
    LmsAnalyticsRiskAlertCuePageDto,
    _$LmsAnalyticsRiskAlertCuePageDto,
  ];

  @override
  final String wireName = r'LmsAnalyticsRiskAlertCuePageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsAnalyticsRiskAlertCuePageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [
        FullType(LmsAnalyticsRiskAlertCueRowDto),
      ]),
    );
    yield r'meta';
    yield serializers.serialize(
      object.meta,
      specifiedType: const FullType(LmsAnalyticsRiskAlertCuePageMetaDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsAnalyticsRiskAlertCuePageDto object, {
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
    required LmsAnalyticsRiskAlertCuePageDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'data':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(LmsAnalyticsRiskAlertCueRowDto),
                    ]),
                  )
                  as BuiltList<LmsAnalyticsRiskAlertCueRowDto>;
          result.data.replace(valueDes);
          break;
        case r'meta':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      LmsAnalyticsRiskAlertCuePageMetaDto,
                    ),
                  )
                  as LmsAnalyticsRiskAlertCuePageMetaDto;
          result.meta.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsAnalyticsRiskAlertCuePageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsAnalyticsRiskAlertCuePageDtoBuilder();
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
