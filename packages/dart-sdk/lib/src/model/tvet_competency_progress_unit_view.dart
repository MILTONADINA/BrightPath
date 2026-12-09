//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/tvet_competency_unit_derivation_view.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tvet_competency_progress_unit_view.g.dart';

/// TvetCompetencyProgressUnitView
///
/// Properties:
/// * [unitKey]
/// * [unitVersionId]
/// * [state]
/// * [result]
/// * [competent]
/// * [derivation]
@BuiltValue()
abstract class TvetCompetencyProgressUnitView
    implements
        Built<
          TvetCompetencyProgressUnitView,
          TvetCompetencyProgressUnitViewBuilder
        > {
  @BuiltValueField(wireName: r'unitKey')
  String get unitKey;

  @BuiltValueField(wireName: r'unitVersionId')
  String get unitVersionId;

  @BuiltValueField(wireName: r'state')
  TvetCompetencyProgressUnitViewStateEnum get state;
  // enum stateEnum {  unassessed,  missing,  pending,  conflicted,  invalidated,  assessed,  };

  @BuiltValueField(wireName: r'result')
  String? get result;

  @BuiltValueField(wireName: r'competent')
  bool get competent;

  @BuiltValueField(wireName: r'derivation')
  TvetCompetencyUnitDerivationView get derivation;

  TvetCompetencyProgressUnitView._();

  factory TvetCompetencyProgressUnitView([
    void updates(TvetCompetencyProgressUnitViewBuilder b),
  ]) = _$TvetCompetencyProgressUnitView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TvetCompetencyProgressUnitViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TvetCompetencyProgressUnitView> get serializer =>
      _$TvetCompetencyProgressUnitViewSerializer();
}

class _$TvetCompetencyProgressUnitViewSerializer
    implements PrimitiveSerializer<TvetCompetencyProgressUnitView> {
  @override
  final Iterable<Type> types = const [
    TvetCompetencyProgressUnitView,
    _$TvetCompetencyProgressUnitView,
  ];

  @override
  final String wireName = r'TvetCompetencyProgressUnitView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TvetCompetencyProgressUnitView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'unitKey';
    yield serializers.serialize(
      object.unitKey,
      specifiedType: const FullType(String),
    );
    yield r'unitVersionId';
    yield serializers.serialize(
      object.unitVersionId,
      specifiedType: const FullType(String),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(TvetCompetencyProgressUnitViewStateEnum),
    );
    yield r'result';
    yield object.result == null
        ? null
        : serializers.serialize(
            object.result,
            specifiedType: const FullType.nullable(String),
          );
    yield r'competent';
    yield serializers.serialize(
      object.competent,
      specifiedType: const FullType(bool),
    );
    yield r'derivation';
    yield serializers.serialize(
      object.derivation,
      specifiedType: const FullType(TvetCompetencyUnitDerivationView),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TvetCompetencyProgressUnitView object, {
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
    required TvetCompetencyProgressUnitViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'unitKey':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.unitKey = valueDes;
          break;
        case r'unitVersionId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.unitVersionId = valueDes;
          break;
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TvetCompetencyProgressUnitViewStateEnum,
                    ),
                  )
                  as TvetCompetencyProgressUnitViewStateEnum;
          result.state = valueDes;
          break;
        case r'result':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.result = valueDes;
          break;
        case r'competent':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.competent = valueDes;
          break;
        case r'derivation':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TvetCompetencyUnitDerivationView,
                    ),
                  )
                  as TvetCompetencyUnitDerivationView;
          result.derivation.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TvetCompetencyProgressUnitView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TvetCompetencyProgressUnitViewBuilder();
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

class TvetCompetencyProgressUnitViewStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'unassessed')
  static const TvetCompetencyProgressUnitViewStateEnum unassessed =
      _$tvetCompetencyProgressUnitViewStateEnum_unassessed;
  @BuiltValueEnumConst(wireName: r'missing')
  static const TvetCompetencyProgressUnitViewStateEnum missing =
      _$tvetCompetencyProgressUnitViewStateEnum_missing;
  @BuiltValueEnumConst(wireName: r'pending')
  static const TvetCompetencyProgressUnitViewStateEnum pending =
      _$tvetCompetencyProgressUnitViewStateEnum_pending;
  @BuiltValueEnumConst(wireName: r'conflicted')
  static const TvetCompetencyProgressUnitViewStateEnum conflicted =
      _$tvetCompetencyProgressUnitViewStateEnum_conflicted;
  @BuiltValueEnumConst(wireName: r'invalidated')
  static const TvetCompetencyProgressUnitViewStateEnum invalidated =
      _$tvetCompetencyProgressUnitViewStateEnum_invalidated;
  @BuiltValueEnumConst(wireName: r'assessed')
  static const TvetCompetencyProgressUnitViewStateEnum assessed =
      _$tvetCompetencyProgressUnitViewStateEnum_assessed;

  static Serializer<TvetCompetencyProgressUnitViewStateEnum> get serializer =>
      _$tvetCompetencyProgressUnitViewStateEnumSerializer;

  const TvetCompetencyProgressUnitViewStateEnum._(String name) : super(name);

  static BuiltSet<TvetCompetencyProgressUnitViewStateEnum> get values =>
      _$tvetCompetencyProgressUnitViewStateEnumValues;
  static TvetCompetencyProgressUnitViewStateEnum valueOf(String name) =>
      _$tvetCompetencyProgressUnitViewStateEnumValueOf(name);
}
