//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'risk_alert_item_dto.g.dart';

/// RiskAlertItemDto
///
/// Properties:
/// * [id]
/// * [studentId]
/// * [studentName]
/// * [alertType]
/// * [severity]
/// * [description]
/// * [status]
/// * [createdAt]
/// * [acknowledgedAt]
/// * [resolvedAt]
@BuiltValue()
abstract class RiskAlertItemDto
    implements Built<RiskAlertItemDto, RiskAlertItemDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'student_id')
  String get studentId;

  @BuiltValueField(wireName: r'student_name')
  String? get studentName;

  @BuiltValueField(wireName: r'alert_type')
  String get alertType;

  @BuiltValueField(wireName: r'severity')
  String get severity;

  @BuiltValueField(wireName: r'description')
  String get description;

  @BuiltValueField(wireName: r'status')
  RiskAlertItemDtoStatusEnum get status;
  // enum statusEnum {  new,  acknowledged,  resolved,  dismissed,  };

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  @BuiltValueField(wireName: r'acknowledged_at')
  DateTime? get acknowledgedAt;

  @BuiltValueField(wireName: r'resolved_at')
  DateTime? get resolvedAt;

  RiskAlertItemDto._();

  factory RiskAlertItemDto([void updates(RiskAlertItemDtoBuilder b)]) =
      _$RiskAlertItemDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RiskAlertItemDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RiskAlertItemDto> get serializer =>
      _$RiskAlertItemDtoSerializer();
}

class _$RiskAlertItemDtoSerializer
    implements PrimitiveSerializer<RiskAlertItemDto> {
  @override
  final Iterable<Type> types = const [RiskAlertItemDto, _$RiskAlertItemDto];

  @override
  final String wireName = r'RiskAlertItemDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RiskAlertItemDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'student_id';
    yield serializers.serialize(
      object.studentId,
      specifiedType: const FullType(String),
    );
    if (object.studentName != null) {
      yield r'student_name';
      yield serializers.serialize(
        object.studentName,
        specifiedType: const FullType(String),
      );
    }
    yield r'alert_type';
    yield serializers.serialize(
      object.alertType,
      specifiedType: const FullType(String),
    );
    yield r'severity';
    yield serializers.serialize(
      object.severity,
      specifiedType: const FullType(String),
    );
    yield r'description';
    yield serializers.serialize(
      object.description,
      specifiedType: const FullType(String),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(RiskAlertItemDtoStatusEnum),
    );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
    if (object.acknowledgedAt != null) {
      yield r'acknowledged_at';
      yield serializers.serialize(
        object.acknowledgedAt,
        specifiedType: const FullType(DateTime),
      );
    }
    if (object.resolvedAt != null) {
      yield r'resolved_at';
      yield serializers.serialize(
        object.resolvedAt,
        specifiedType: const FullType(DateTime),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    RiskAlertItemDto object, {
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
    required RiskAlertItemDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.id = valueDes;
          break;
        case r'student_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.studentId = valueDes;
          break;
        case r'student_name':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.studentName = valueDes;
          break;
        case r'alert_type':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.alertType = valueDes;
          break;
        case r'severity':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.severity = valueDes;
          break;
        case r'description':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.description = valueDes;
          break;
        case r'status':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(RiskAlertItemDtoStatusEnum),
          ) as RiskAlertItemDtoStatusEnum;
          result.status = valueDes;
          break;
        case r'created_at':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.createdAt = valueDes;
          break;
        case r'acknowledged_at':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.acknowledgedAt = valueDes;
          break;
        case r'resolved_at':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.resolvedAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RiskAlertItemDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RiskAlertItemDtoBuilder();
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

class RiskAlertItemDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'new')
  static const RiskAlertItemDtoStatusEnum new_ =
      _$riskAlertItemDtoStatusEnum_new_;
  @BuiltValueEnumConst(wireName: r'acknowledged')
  static const RiskAlertItemDtoStatusEnum acknowledged =
      _$riskAlertItemDtoStatusEnum_acknowledged;
  @BuiltValueEnumConst(wireName: r'resolved')
  static const RiskAlertItemDtoStatusEnum resolved =
      _$riskAlertItemDtoStatusEnum_resolved;
  @BuiltValueEnumConst(wireName: r'dismissed')
  static const RiskAlertItemDtoStatusEnum dismissed =
      _$riskAlertItemDtoStatusEnum_dismissed;

  static Serializer<RiskAlertItemDtoStatusEnum> get serializer =>
      _$riskAlertItemDtoStatusEnumSerializer;

  const RiskAlertItemDtoStatusEnum._(String name) : super(name);

  static BuiltSet<RiskAlertItemDtoStatusEnum> get values =>
      _$riskAlertItemDtoStatusEnumValues;
  static RiskAlertItemDtoStatusEnum valueOf(String name) =>
      _$riskAlertItemDtoStatusEnumValueOf(name);
}
