//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/tvet_competency_unit_version_view.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tvet_competency_unit_version_page_view.g.dart';

/// TvetCompetencyUnitVersionPageView
///
/// Properties:
/// * [data]
/// * [page]
/// * [limit]
/// * [total]
@BuiltValue()
abstract class TvetCompetencyUnitVersionPageView
    implements
        Built<
          TvetCompetencyUnitVersionPageView,
          TvetCompetencyUnitVersionPageViewBuilder
        > {
  @BuiltValueField(wireName: r'data')
  BuiltList<TvetCompetencyUnitVersionView> get data;

  @BuiltValueField(wireName: r'page')
  int get page;

  @BuiltValueField(wireName: r'limit')
  int get limit;

  @BuiltValueField(wireName: r'total')
  int get total;

  TvetCompetencyUnitVersionPageView._();

  factory TvetCompetencyUnitVersionPageView([
    void updates(TvetCompetencyUnitVersionPageViewBuilder b),
  ]) = _$TvetCompetencyUnitVersionPageView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TvetCompetencyUnitVersionPageViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TvetCompetencyUnitVersionPageView> get serializer =>
      _$TvetCompetencyUnitVersionPageViewSerializer();
}

class _$TvetCompetencyUnitVersionPageViewSerializer
    implements PrimitiveSerializer<TvetCompetencyUnitVersionPageView> {
  @override
  final Iterable<Type> types = const [
    TvetCompetencyUnitVersionPageView,
    _$TvetCompetencyUnitVersionPageView,
  ];

  @override
  final String wireName = r'TvetCompetencyUnitVersionPageView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TvetCompetencyUnitVersionPageView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [
        FullType(TvetCompetencyUnitVersionView),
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
    TvetCompetencyUnitVersionPageView object, {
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
    required TvetCompetencyUnitVersionPageViewBuilder result,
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
                      FullType(TvetCompetencyUnitVersionView),
                    ]),
                  )
                  as BuiltList<TvetCompetencyUnitVersionView>;
          result.data.replace(valueDes);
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
  TvetCompetencyUnitVersionPageView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TvetCompetencyUnitVersionPageViewBuilder();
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
