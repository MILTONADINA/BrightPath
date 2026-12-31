//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/tvet_competency_attempt_view.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tvet_competency_attempt_page_view.g.dart';

/// TvetCompetencyAttemptPageView
///
/// Properties:
/// * [pagination]
/// * [limit]
/// * [nextCursor]
/// * [data]
@BuiltValue()
abstract class TvetCompetencyAttemptPageView
    implements
        Built<TvetCompetencyAttemptPageView,
            TvetCompetencyAttemptPageViewBuilder> {
  @BuiltValueField(wireName: r'pagination')
  TvetCompetencyAttemptPageViewPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  @BuiltValueField(wireName: r'limit')
  int get limit;

  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  @BuiltValueField(wireName: r'data')
  BuiltList<TvetCompetencyAttemptView> get data;

  TvetCompetencyAttemptPageView._();

  factory TvetCompetencyAttemptPageView(
          [void updates(TvetCompetencyAttemptPageViewBuilder b)]) =
      _$TvetCompetencyAttemptPageView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TvetCompetencyAttemptPageViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TvetCompetencyAttemptPageView> get serializer =>
      _$TvetCompetencyAttemptPageViewSerializer();
}

class _$TvetCompetencyAttemptPageViewSerializer
    implements PrimitiveSerializer<TvetCompetencyAttemptPageView> {
  @override
  final Iterable<Type> types = const [
    TvetCompetencyAttemptPageView,
    _$TvetCompetencyAttemptPageView
  ];

  @override
  final String wireName = r'TvetCompetencyAttemptPageView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TvetCompetencyAttemptPageView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType:
          const FullType(TvetCompetencyAttemptPageViewPaginationEnum),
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
      specifiedType:
          const FullType(BuiltList, [FullType(TvetCompetencyAttemptView)]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TvetCompetencyAttemptPageView object, {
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
    required TvetCompetencyAttemptPageViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'pagination':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(TvetCompetencyAttemptPageViewPaginationEnum),
          ) as TvetCompetencyAttemptPageViewPaginationEnum;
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
                BuiltList, [FullType(TvetCompetencyAttemptView)]),
          ) as BuiltList<TvetCompetencyAttemptView>;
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
  TvetCompetencyAttemptPageView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TvetCompetencyAttemptPageViewBuilder();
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

class TvetCompetencyAttemptPageViewPaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const TvetCompetencyAttemptPageViewPaginationEnum LIVE_KEYSET =
      _$tvetCompetencyAttemptPageViewPaginationEnum_LIVE_KEYSET;

  static Serializer<TvetCompetencyAttemptPageViewPaginationEnum>
      get serializer => _$tvetCompetencyAttemptPageViewPaginationEnumSerializer;

  const TvetCompetencyAttemptPageViewPaginationEnum._(String name)
      : super(name);

  static BuiltSet<TvetCompetencyAttemptPageViewPaginationEnum> get values =>
      _$tvetCompetencyAttemptPageViewPaginationEnumValues;
  static TvetCompetencyAttemptPageViewPaginationEnum valueOf(String name) =>
      _$tvetCompetencyAttemptPageViewPaginationEnumValueOf(name);
}
