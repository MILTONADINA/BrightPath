//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/university_tertiary_academic_period_version_view.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'period_history_page.g.dart';

/// PeriodHistoryPage
///
/// Properties:
/// * [pagination]
/// * [items]
@BuiltValue()
abstract class PeriodHistoryPage
    implements Built<PeriodHistoryPage, PeriodHistoryPageBuilder> {
  @BuiltValueField(wireName: r'pagination')
  PeriodHistoryPagePaginationEnum get pagination;
  // enum paginationEnum {  STATIC_BOUNDED,  };

  @BuiltValueField(wireName: r'items')
  BuiltList<UniversityTertiaryAcademicPeriodVersionView> get items;

  PeriodHistoryPage._();

  factory PeriodHistoryPage([void updates(PeriodHistoryPageBuilder b)]) =
      _$PeriodHistoryPage;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PeriodHistoryPageBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PeriodHistoryPage> get serializer =>
      _$PeriodHistoryPageSerializer();
}

class _$PeriodHistoryPageSerializer
    implements PrimitiveSerializer<PeriodHistoryPage> {
  @override
  final Iterable<Type> types = const [PeriodHistoryPage, _$PeriodHistoryPage];

  @override
  final String wireName = r'PeriodHistoryPage';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PeriodHistoryPage object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType: const FullType(PeriodHistoryPagePaginationEnum),
    );
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType: const FullType(
          BuiltList, [FullType(UniversityTertiaryAcademicPeriodVersionView)]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PeriodHistoryPage object, {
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
    required PeriodHistoryPageBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'pagination':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(PeriodHistoryPagePaginationEnum),
          ) as PeriodHistoryPagePaginationEnum;
          result.pagination = valueDes;
          break;
        case r'items':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(BuiltList,
                [FullType(UniversityTertiaryAcademicPeriodVersionView)]),
          ) as BuiltList<UniversityTertiaryAcademicPeriodVersionView>;
          result.items.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PeriodHistoryPage deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PeriodHistoryPageBuilder();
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

class PeriodHistoryPagePaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'STATIC_BOUNDED')
  static const PeriodHistoryPagePaginationEnum STATIC_BOUNDED =
      _$periodHistoryPagePaginationEnum_STATIC_BOUNDED;

  static Serializer<PeriodHistoryPagePaginationEnum> get serializer =>
      _$periodHistoryPagePaginationEnumSerializer;

  const PeriodHistoryPagePaginationEnum._(String name) : super(name);

  static BuiltSet<PeriodHistoryPagePaginationEnum> get values =>
      _$periodHistoryPagePaginationEnumValues;
  static PeriodHistoryPagePaginationEnum valueOf(String name) =>
      _$periodHistoryPagePaginationEnumValueOf(name);
}
