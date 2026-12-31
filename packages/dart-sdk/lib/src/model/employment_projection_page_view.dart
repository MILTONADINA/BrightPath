//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/employment_relationships_page_meta_dto.dart';
import 'package:brightpath_api/src/model/employment_projection_view.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'employment_projection_page_view.g.dart';

/// EmploymentProjectionPageView
///
/// Properties:
/// * [pagination]
/// * [data]
/// * [meta]
@BuiltValue()
abstract class EmploymentProjectionPageView
    implements
        Built<EmploymentProjectionPageView,
            EmploymentProjectionPageViewBuilder> {
  @BuiltValueField(wireName: r'pagination')
  EmploymentProjectionPageViewPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  @BuiltValueField(wireName: r'data')
  BuiltList<EmploymentProjectionView> get data;

  @BuiltValueField(wireName: r'meta')
  EmploymentRelationshipsPageMetaDto get meta;

  EmploymentProjectionPageView._();

  factory EmploymentProjectionPageView(
          [void updates(EmploymentProjectionPageViewBuilder b)]) =
      _$EmploymentProjectionPageView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(EmploymentProjectionPageViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<EmploymentProjectionPageView> get serializer =>
      _$EmploymentProjectionPageViewSerializer();
}

class _$EmploymentProjectionPageViewSerializer
    implements PrimitiveSerializer<EmploymentProjectionPageView> {
  @override
  final Iterable<Type> types = const [
    EmploymentProjectionPageView,
    _$EmploymentProjectionPageView
  ];

  @override
  final String wireName = r'EmploymentProjectionPageView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    EmploymentProjectionPageView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType: const FullType(EmploymentProjectionPageViewPaginationEnum),
    );
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType:
          const FullType(BuiltList, [FullType(EmploymentProjectionView)]),
    );
    yield r'meta';
    yield serializers.serialize(
      object.meta,
      specifiedType: const FullType(EmploymentRelationshipsPageMetaDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    EmploymentProjectionPageView object, {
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
    required EmploymentProjectionPageViewBuilder result,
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
                const FullType(EmploymentProjectionPageViewPaginationEnum),
          ) as EmploymentProjectionPageViewPaginationEnum;
          result.pagination = valueDes;
          break;
        case r'data':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(BuiltList, [FullType(EmploymentProjectionView)]),
          ) as BuiltList<EmploymentProjectionView>;
          result.data.replace(valueDes);
          break;
        case r'meta':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(EmploymentRelationshipsPageMetaDto),
          ) as EmploymentRelationshipsPageMetaDto;
          result.meta.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  EmploymentProjectionPageView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = EmploymentProjectionPageViewBuilder();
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

class EmploymentProjectionPageViewPaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const EmploymentProjectionPageViewPaginationEnum LIVE_KEYSET =
      _$employmentProjectionPageViewPaginationEnum_LIVE_KEYSET;

  static Serializer<EmploymentProjectionPageViewPaginationEnum>
      get serializer => _$employmentProjectionPageViewPaginationEnumSerializer;

  const EmploymentProjectionPageViewPaginationEnum._(String name) : super(name);

  static BuiltSet<EmploymentProjectionPageViewPaginationEnum> get values =>
      _$employmentProjectionPageViewPaginationEnumValues;
  static EmploymentProjectionPageViewPaginationEnum valueOf(String name) =>
      _$employmentProjectionPageViewPaginationEnumValueOf(name);
}
