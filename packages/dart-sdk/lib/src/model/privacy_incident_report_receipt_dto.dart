//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'privacy_incident_report_receipt_dto.g.dart';

/// PrivacyIncidentReportReceiptDto
///
/// Properties:
/// * [id]
/// * [version]
/// * [state]
@BuiltValue()
abstract class PrivacyIncidentReportReceiptDto
    implements
        Built<
          PrivacyIncidentReportReceiptDto,
          PrivacyIncidentReportReceiptDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'version')
  num get version;

  @BuiltValueField(wireName: r'state')
  PrivacyIncidentReportReceiptDtoStateEnum get state;
  // enum stateEnum {  REPORTED,  TRIAGE,  CONTAINMENT,  EVIDENCE,  ASSESSMENT,  NOTIFICATION_DECISION,  NOTIFIED,  RECOVERY,  CORRECTION,  CLOSED,  };

  PrivacyIncidentReportReceiptDto._();

  factory PrivacyIncidentReportReceiptDto([
    void updates(PrivacyIncidentReportReceiptDtoBuilder b),
  ]) = _$PrivacyIncidentReportReceiptDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PrivacyIncidentReportReceiptDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PrivacyIncidentReportReceiptDto> get serializer =>
      _$PrivacyIncidentReportReceiptDtoSerializer();
}

class _$PrivacyIncidentReportReceiptDtoSerializer
    implements PrimitiveSerializer<PrivacyIncidentReportReceiptDto> {
  @override
  final Iterable<Type> types = const [
    PrivacyIncidentReportReceiptDto,
    _$PrivacyIncidentReportReceiptDto,
  ];

  @override
  final String wireName = r'PrivacyIncidentReportReceiptDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PrivacyIncidentReportReceiptDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(num),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(PrivacyIncidentReportReceiptDtoStateEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PrivacyIncidentReportReceiptDto object, {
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
    required PrivacyIncidentReportReceiptDtoBuilder result,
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
        case r'version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.version = valueDes;
          break;
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      PrivacyIncidentReportReceiptDtoStateEnum,
                    ),
                  )
                  as PrivacyIncidentReportReceiptDtoStateEnum;
          result.state = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PrivacyIncidentReportReceiptDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PrivacyIncidentReportReceiptDtoBuilder();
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

class PrivacyIncidentReportReceiptDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'REPORTED')
  static const PrivacyIncidentReportReceiptDtoStateEnum REPORTED =
      _$privacyIncidentReportReceiptDtoStateEnum_REPORTED;
  @BuiltValueEnumConst(wireName: r'TRIAGE')
  static const PrivacyIncidentReportReceiptDtoStateEnum TRIAGE =
      _$privacyIncidentReportReceiptDtoStateEnum_TRIAGE;
  @BuiltValueEnumConst(wireName: r'CONTAINMENT')
  static const PrivacyIncidentReportReceiptDtoStateEnum CONTAINMENT =
      _$privacyIncidentReportReceiptDtoStateEnum_CONTAINMENT;
  @BuiltValueEnumConst(wireName: r'EVIDENCE')
  static const PrivacyIncidentReportReceiptDtoStateEnum EVIDENCE =
      _$privacyIncidentReportReceiptDtoStateEnum_EVIDENCE;
  @BuiltValueEnumConst(wireName: r'ASSESSMENT')
  static const PrivacyIncidentReportReceiptDtoStateEnum ASSESSMENT =
      _$privacyIncidentReportReceiptDtoStateEnum_ASSESSMENT;
  @BuiltValueEnumConst(wireName: r'NOTIFICATION_DECISION')
  static const PrivacyIncidentReportReceiptDtoStateEnum NOTIFICATION_DECISION =
      _$privacyIncidentReportReceiptDtoStateEnum_NOTIFICATION_DECISION;
  @BuiltValueEnumConst(wireName: r'NOTIFIED')
  static const PrivacyIncidentReportReceiptDtoStateEnum NOTIFIED =
      _$privacyIncidentReportReceiptDtoStateEnum_NOTIFIED;
  @BuiltValueEnumConst(wireName: r'RECOVERY')
  static const PrivacyIncidentReportReceiptDtoStateEnum RECOVERY =
      _$privacyIncidentReportReceiptDtoStateEnum_RECOVERY;
  @BuiltValueEnumConst(wireName: r'CORRECTION')
  static const PrivacyIncidentReportReceiptDtoStateEnum CORRECTION =
      _$privacyIncidentReportReceiptDtoStateEnum_CORRECTION;
  @BuiltValueEnumConst(wireName: r'CLOSED')
  static const PrivacyIncidentReportReceiptDtoStateEnum CLOSED =
      _$privacyIncidentReportReceiptDtoStateEnum_CLOSED;

  static Serializer<PrivacyIncidentReportReceiptDtoStateEnum> get serializer =>
      _$privacyIncidentReportReceiptDtoStateEnumSerializer;

  const PrivacyIncidentReportReceiptDtoStateEnum._(String name) : super(name);

  static BuiltSet<PrivacyIncidentReportReceiptDtoStateEnum> get values =>
      _$privacyIncidentReportReceiptDtoStateEnumValues;
  static PrivacyIncidentReportReceiptDtoStateEnum valueOf(String name) =>
      _$privacyIncidentReportReceiptDtoStateEnumValueOf(name);
}
