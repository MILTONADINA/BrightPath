//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/tvet_competency_award_decision_view.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tvet_competency_award_decision_page_view.g.dart';

/// TvetCompetencyAwardDecisionPageView
///
/// Properties:
/// * [pagination]
/// * [limit]
/// * [nextCursor]
/// * [data]
@BuiltValue()
abstract class TvetCompetencyAwardDecisionPageView
    implements
        Built<TvetCompetencyAwardDecisionPageView,
            TvetCompetencyAwardDecisionPageViewBuilder> {
  @BuiltValueField(wireName: r'pagination')
  TvetCompetencyAwardDecisionPageViewPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  @BuiltValueField(wireName: r'limit')
  int get limit;

  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  @BuiltValueField(wireName: r'data')
  BuiltList<TvetCompetencyAwardDecisionView> get data;

  TvetCompetencyAwardDecisionPageView._();

  factory TvetCompetencyAwardDecisionPageView(
          [void updates(TvetCompetencyAwardDecisionPageViewBuilder b)]) =
      _$TvetCompetencyAwardDecisionPageView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TvetCompetencyAwardDecisionPageViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TvetCompetencyAwardDecisionPageView> get serializer =>
      _$TvetCompetencyAwardDecisionPageViewSerializer();
}

class _$TvetCompetencyAwardDecisionPageViewSerializer
    implements PrimitiveSerializer<TvetCompetencyAwardDecisionPageView> {
  @override
  final Iterable<Type> types = const [
    TvetCompetencyAwardDecisionPageView,
    _$TvetCompetencyAwardDecisionPageView
  ];

  @override
  final String wireName = r'TvetCompetencyAwardDecisionPageView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TvetCompetencyAwardDecisionPageView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType:
          const FullType(TvetCompetencyAwardDecisionPageViewPaginationEnum),
    );
    yield r'limit';
    yield serializers.serialize(
      object.limit,
      specifiedType: const FullType(int),
    );
    yield r'next_cursor';
    yield object.nextCursor == null
        ? null
        : serializers.serialize(
            object.nextCursor,
            specifiedType: const FullType.nullable(String),
          );
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(
          BuiltList, [FullType(TvetCompetencyAwardDecisionView)]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TvetCompetencyAwardDecisionPageView object, {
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
    required TvetCompetencyAwardDecisionPageViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'pagination':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
                TvetCompetencyAwardDecisionPageViewPaginationEnum),
          ) as TvetCompetencyAwardDecisionPageViewPaginationEnum;
          result.pagination = valueDes;
          break;
        case r'limit':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(int),
          ) as int;
          result.limit = valueDes;
          break;
        case r'next_cursor':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.nextCursor = valueDes;
          break;
        case r'data':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
                BuiltList, [FullType(TvetCompetencyAwardDecisionView)]),
          ) as BuiltList<TvetCompetencyAwardDecisionView>;
          result.data.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TvetCompetencyAwardDecisionPageView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TvetCompetencyAwardDecisionPageViewBuilder();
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

class TvetCompetencyAwardDecisionPageViewPaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const TvetCompetencyAwardDecisionPageViewPaginationEnum LIVE_KEYSET =
      _$tvetCompetencyAwardDecisionPageViewPaginationEnum_LIVE_KEYSET;

  static Serializer<TvetCompetencyAwardDecisionPageViewPaginationEnum>
      get serializer =>
          _$tvetCompetencyAwardDecisionPageViewPaginationEnumSerializer;

  const TvetCompetencyAwardDecisionPageViewPaginationEnum._(String name)
      : super(name);

  static BuiltSet<TvetCompetencyAwardDecisionPageViewPaginationEnum>
      get values => _$tvetCompetencyAwardDecisionPageViewPaginationEnumValues;
  static TvetCompetencyAwardDecisionPageViewPaginationEnum valueOf(
          String name) =>
      _$tvetCompetencyAwardDecisionPageViewPaginationEnumValueOf(name);
}
