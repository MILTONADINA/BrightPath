//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'conduct_appeal_decision_view.g.dart';

/// ConductAppealDecisionView
///
/// Properties:
/// * [id]
/// * [appealId]
/// * [outcome]
@BuiltValue()
abstract class ConductAppealDecisionView
    implements
        Built<ConductAppealDecisionView, ConductAppealDecisionViewBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'appeal_id')
  String get appealId;

  @BuiltValueField(wireName: r'outcome')
  ConductAppealDecisionViewOutcomeEnum get outcome;
  // enum outcomeEnum {  upheld,  overturned,  };

  ConductAppealDecisionView._();

  factory ConductAppealDecisionView([
    void updates(ConductAppealDecisionViewBuilder b),
  ]) = _$ConductAppealDecisionView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ConductAppealDecisionViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ConductAppealDecisionView> get serializer =>
      _$ConductAppealDecisionViewSerializer();
}

class _$ConductAppealDecisionViewSerializer
    implements PrimitiveSerializer<ConductAppealDecisionView> {
  @override
  final Iterable<Type> types = const [
    ConductAppealDecisionView,
    _$ConductAppealDecisionView,
  ];

  @override
  final String wireName = r'ConductAppealDecisionView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ConductAppealDecisionView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'appeal_id';
    yield serializers.serialize(
      object.appealId,
      specifiedType: const FullType(String),
    );
    yield r'outcome';
    yield serializers.serialize(
      object.outcome,
      specifiedType: const FullType(ConductAppealDecisionViewOutcomeEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ConductAppealDecisionView object, {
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
    required ConductAppealDecisionViewBuilder result,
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
        case r'appeal_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.appealId = valueDes;
          break;
        case r'outcome':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      ConductAppealDecisionViewOutcomeEnum,
                    ),
                  )
                  as ConductAppealDecisionViewOutcomeEnum;
          result.outcome = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ConductAppealDecisionView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ConductAppealDecisionViewBuilder();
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

class ConductAppealDecisionViewOutcomeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'upheld')
  static const ConductAppealDecisionViewOutcomeEnum upheld =
      _$conductAppealDecisionViewOutcomeEnum_upheld;
  @BuiltValueEnumConst(wireName: r'overturned')
  static const ConductAppealDecisionViewOutcomeEnum overturned =
      _$conductAppealDecisionViewOutcomeEnum_overturned;

  static Serializer<ConductAppealDecisionViewOutcomeEnum> get serializer =>
      _$conductAppealDecisionViewOutcomeEnumSerializer;

  const ConductAppealDecisionViewOutcomeEnum._(String name) : super(name);

  static BuiltSet<ConductAppealDecisionViewOutcomeEnum> get values =>
      _$conductAppealDecisionViewOutcomeEnumValues;
  static ConductAppealDecisionViewOutcomeEnum valueOf(String name) =>
      _$conductAppealDecisionViewOutcomeEnumValueOf(name);
}
