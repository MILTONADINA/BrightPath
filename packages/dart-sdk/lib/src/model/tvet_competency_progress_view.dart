//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/tvet_competency_progress_unit_view.dart';
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/tvet_competency_progress_counts_view.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tvet_competency_progress_view.g.dart';

/// TvetCompetencyProgressView
///
/// Properties:
/// * [denominator]
/// * [ruleVersionIds]
/// * [counts]
/// * [percentage]
/// * [formula]
/// * [emptyReason]
/// * [snapshotAt]
/// * [units]
/// * [page]
/// * [limit]
/// * [total]
@BuiltValue()
abstract class TvetCompetencyProgressView
    implements
        Built<TvetCompetencyProgressView, TvetCompetencyProgressViewBuilder> {
  @BuiltValueField(wireName: r'denominator')
  int get denominator;

  @BuiltValueField(wireName: r'ruleVersionIds')
  BuiltList<String> get ruleVersionIds;

  @BuiltValueField(wireName: r'counts')
  TvetCompetencyProgressCountsView get counts;

  @BuiltValueField(wireName: r'percentage')
  num? get percentage;

  @BuiltValueField(wireName: r'formula')
  String get formula;

  @BuiltValueField(wireName: r'emptyReason')
  TvetCompetencyProgressViewEmptyReasonEnum? get emptyReason;
  // enum emptyReasonEnum {  no_competencies_defined,  };

  @BuiltValueField(wireName: r'snapshotAt')
  DateTime get snapshotAt;

  @BuiltValueField(wireName: r'units')
  BuiltList<TvetCompetencyProgressUnitView> get units;

  @BuiltValueField(wireName: r'page')
  int get page;

  @BuiltValueField(wireName: r'limit')
  int get limit;

  @BuiltValueField(wireName: r'total')
  int get total;

  TvetCompetencyProgressView._();

  factory TvetCompetencyProgressView([
    void updates(TvetCompetencyProgressViewBuilder b),
  ]) = _$TvetCompetencyProgressView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TvetCompetencyProgressViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TvetCompetencyProgressView> get serializer =>
      _$TvetCompetencyProgressViewSerializer();
}

class _$TvetCompetencyProgressViewSerializer
    implements PrimitiveSerializer<TvetCompetencyProgressView> {
  @override
  final Iterable<Type> types = const [
    TvetCompetencyProgressView,
    _$TvetCompetencyProgressView,
  ];

  @override
  final String wireName = r'TvetCompetencyProgressView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TvetCompetencyProgressView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'denominator';
    yield serializers.serialize(
      object.denominator,
      specifiedType: const FullType(int),
    );
    yield r'ruleVersionIds';
    yield serializers.serialize(
      object.ruleVersionIds,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'counts';
    yield serializers.serialize(
      object.counts,
      specifiedType: const FullType(TvetCompetencyProgressCountsView),
    );
    yield r'percentage';
    yield object.percentage == null
        ? null
        : serializers.serialize(
            object.percentage,
            specifiedType: const FullType.nullable(num),
          );
    yield r'formula';
    yield serializers.serialize(
      object.formula,
      specifiedType: const FullType(String),
    );
    yield r'emptyReason';
    yield object.emptyReason == null
        ? null
        : serializers.serialize(
            object.emptyReason,
            specifiedType: const FullType.nullable(
              TvetCompetencyProgressViewEmptyReasonEnum,
            ),
          );
    yield r'snapshotAt';
    yield serializers.serialize(
      object.snapshotAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'units';
    yield serializers.serialize(
      object.units,
      specifiedType: const FullType(BuiltList, [
        FullType(TvetCompetencyProgressUnitView),
      ]),
    );
    yield r'page';
    yield serializers.serialize(
      object.page,
      specifiedType: const FullType(int),
    );
    yield r'limit';
    yield serializers.serialize(
      object.limit,
      specifiedType: const FullType(int),
    );
    yield r'total';
    yield serializers.serialize(
      object.total,
      specifiedType: const FullType(int),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TvetCompetencyProgressView object, {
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
    required TvetCompetencyProgressViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'denominator':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.denominator = valueDes;
          break;
        case r'ruleVersionIds':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.ruleVersionIds.replace(valueDes);
          break;
        case r'counts':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TvetCompetencyProgressCountsView,
                    ),
                  )
                  as TvetCompetencyProgressCountsView;
          result.counts.replace(valueDes);
          break;
        case r'percentage':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(num),
                  )
                  as num?;
          if (valueDes == null) continue;
          result.percentage = valueDes;
          break;
        case r'formula':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.formula = valueDes;
          break;
        case r'emptyReason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      TvetCompetencyProgressViewEmptyReasonEnum,
                    ),
                  )
                  as TvetCompetencyProgressViewEmptyReasonEnum?;
          if (valueDes == null) continue;
          result.emptyReason = valueDes;
          break;
        case r'snapshotAt':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.snapshotAt = valueDes;
          break;
        case r'units':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(TvetCompetencyProgressUnitView),
                    ]),
                  )
                  as BuiltList<TvetCompetencyProgressUnitView>;
          result.units.replace(valueDes);
          break;
        case r'page':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.page = valueDes;
          break;
        case r'limit':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.limit = valueDes;
          break;
        case r'total':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.total = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TvetCompetencyProgressView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TvetCompetencyProgressViewBuilder();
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

class TvetCompetencyProgressViewEmptyReasonEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'no_competencies_defined')
  static const TvetCompetencyProgressViewEmptyReasonEnum noCompetenciesDefined =
      _$tvetCompetencyProgressViewEmptyReasonEnum_noCompetenciesDefined;

  static Serializer<TvetCompetencyProgressViewEmptyReasonEnum> get serializer =>
      _$tvetCompetencyProgressViewEmptyReasonEnumSerializer;

  const TvetCompetencyProgressViewEmptyReasonEnum._(String name) : super(name);

  static BuiltSet<TvetCompetencyProgressViewEmptyReasonEnum> get values =>
      _$tvetCompetencyProgressViewEmptyReasonEnumValues;
  static TvetCompetencyProgressViewEmptyReasonEnum valueOf(String name) =>
      _$tvetCompetencyProgressViewEmptyReasonEnumValueOf(name);
}
