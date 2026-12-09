//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'conduct_restoration_decision_view.g.dart';

/// ConductRestorationDecisionView
///
/// Properties:
/// * [id]
/// * [outcome]
/// * [decidedAt]
@BuiltValue()
abstract class ConductRestorationDecisionView
    implements
        Built<
          ConductRestorationDecisionView,
          ConductRestorationDecisionViewBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'outcome')
  ConductRestorationDecisionViewOutcomeEnum get outcome;
  // enum outcomeEnum {  upheld,  overturned,  };

  @BuiltValueField(wireName: r'decided_at')
  DateTime get decidedAt;

  ConductRestorationDecisionView._();

  factory ConductRestorationDecisionView([
    void updates(ConductRestorationDecisionViewBuilder b),
  ]) = _$ConductRestorationDecisionView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ConductRestorationDecisionViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ConductRestorationDecisionView> get serializer =>
      _$ConductRestorationDecisionViewSerializer();
}

class _$ConductRestorationDecisionViewSerializer
    implements PrimitiveSerializer<ConductRestorationDecisionView> {
  @override
  final Iterable<Type> types = const [
    ConductRestorationDecisionView,
    _$ConductRestorationDecisionView,
  ];

  @override
  final String wireName = r'ConductRestorationDecisionView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ConductRestorationDecisionView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'outcome';
    yield serializers.serialize(
      object.outcome,
      specifiedType: const FullType(ConductRestorationDecisionViewOutcomeEnum),
    );
    yield r'decided_at';
    yield serializers.serialize(
      object.decidedAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ConductRestorationDecisionView object, {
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
    required ConductRestorationDecisionViewBuilder result,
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
        case r'outcome':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      ConductRestorationDecisionViewOutcomeEnum,
                    ),
                  )
                  as ConductRestorationDecisionViewOutcomeEnum;
          result.outcome = valueDes;
          break;
        case r'decided_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.decidedAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ConductRestorationDecisionView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ConductRestorationDecisionViewBuilder();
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

class ConductRestorationDecisionViewOutcomeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'upheld')
  static const ConductRestorationDecisionViewOutcomeEnum upheld =
      _$conductRestorationDecisionViewOutcomeEnum_upheld;
  @BuiltValueEnumConst(wireName: r'overturned')
  static const ConductRestorationDecisionViewOutcomeEnum overturned =
      _$conductRestorationDecisionViewOutcomeEnum_overturned;

  static Serializer<ConductRestorationDecisionViewOutcomeEnum> get serializer =>
      _$conductRestorationDecisionViewOutcomeEnumSerializer;

  const ConductRestorationDecisionViewOutcomeEnum._(String name) : super(name);

  static BuiltSet<ConductRestorationDecisionViewOutcomeEnum> get values =>
      _$conductRestorationDecisionViewOutcomeEnumValues;
  static ConductRestorationDecisionViewOutcomeEnum valueOf(String name) =>
      _$conductRestorationDecisionViewOutcomeEnumValueOf(name);
}
