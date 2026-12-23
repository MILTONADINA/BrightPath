//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'safety_decision_view.g.dart';

/// SafetyDecisionView
///
/// Properties:
/// * [id]
/// * [workOrderId]
/// * [decision]
/// * [authorityReference]
/// * [recordedAt]
@BuiltValue()
abstract class SafetyDecisionView
    implements Built<SafetyDecisionView, SafetyDecisionViewBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'work_order_id')
  String get workOrderId;

  @BuiltValueField(wireName: r'decision')
  SafetyDecisionViewDecisionEnum get decision;
  // enum decisionEnum {  site_safe,  not_safe,  };

  @BuiltValueField(wireName: r'authority_reference')
  String get authorityReference;

  @BuiltValueField(wireName: r'recorded_at')
  DateTime get recordedAt;

  SafetyDecisionView._();

  factory SafetyDecisionView([void updates(SafetyDecisionViewBuilder b)]) =
      _$SafetyDecisionView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SafetyDecisionViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SafetyDecisionView> get serializer =>
      _$SafetyDecisionViewSerializer();
}

class _$SafetyDecisionViewSerializer
    implements PrimitiveSerializer<SafetyDecisionView> {
  @override
  final Iterable<Type> types = const [SafetyDecisionView, _$SafetyDecisionView];

  @override
  final String wireName = r'SafetyDecisionView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SafetyDecisionView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'work_order_id';
    yield serializers.serialize(
      object.workOrderId,
      specifiedType: const FullType(String),
    );
    yield r'decision';
    yield serializers.serialize(
      object.decision,
      specifiedType: const FullType(SafetyDecisionViewDecisionEnum),
    );
    yield r'authority_reference';
    yield serializers.serialize(
      object.authorityReference,
      specifiedType: const FullType(String),
    );
    yield r'recorded_at';
    yield serializers.serialize(
      object.recordedAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    SafetyDecisionView object, {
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
    required SafetyDecisionViewBuilder result,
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
        case r'work_order_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.workOrderId = valueDes;
          break;
        case r'decision':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(SafetyDecisionViewDecisionEnum),
          ) as SafetyDecisionViewDecisionEnum;
          result.decision = valueDes;
          break;
        case r'authority_reference':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.authorityReference = valueDes;
          break;
        case r'recorded_at':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.recordedAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SafetyDecisionView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SafetyDecisionViewBuilder();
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

class SafetyDecisionViewDecisionEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'site_safe')
  static const SafetyDecisionViewDecisionEnum siteSafe =
      _$safetyDecisionViewDecisionEnum_siteSafe;
  @BuiltValueEnumConst(wireName: r'not_safe')
  static const SafetyDecisionViewDecisionEnum notSafe =
      _$safetyDecisionViewDecisionEnum_notSafe;

  static Serializer<SafetyDecisionViewDecisionEnum> get serializer =>
      _$safetyDecisionViewDecisionEnumSerializer;

  const SafetyDecisionViewDecisionEnum._(String name) : super(name);

  static BuiltSet<SafetyDecisionViewDecisionEnum> get values =>
      _$safetyDecisionViewDecisionEnumValues;
  static SafetyDecisionViewDecisionEnum valueOf(String name) =>
      _$safetyDecisionViewDecisionEnumValueOf(name);
}
