//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/enrolment_membership_list_item.dart';
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/enrolment_membership_page_meta.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'enrolment_membership_page_view.g.dart';

/// EnrolmentMembershipPageView
///
/// Properties:
/// * [data]
/// * [meta]
/// * [pagination]
@BuiltValue()
abstract class EnrolmentMembershipPageView
    implements
        Built<EnrolmentMembershipPageView, EnrolmentMembershipPageViewBuilder> {
  @BuiltValueField(wireName: r'data')
  BuiltList<EnrolmentMembershipListItem> get data;

  @BuiltValueField(wireName: r'meta')
  EnrolmentMembershipPageMeta get meta;

  @BuiltValueField(wireName: r'pagination')
  EnrolmentMembershipPageViewPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  EnrolmentMembershipPageView._();

  factory EnrolmentMembershipPageView(
          [void updates(EnrolmentMembershipPageViewBuilder b)]) =
      _$EnrolmentMembershipPageView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(EnrolmentMembershipPageViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<EnrolmentMembershipPageView> get serializer =>
      _$EnrolmentMembershipPageViewSerializer();
}

class _$EnrolmentMembershipPageViewSerializer
    implements PrimitiveSerializer<EnrolmentMembershipPageView> {
  @override
  final Iterable<Type> types = const [
    EnrolmentMembershipPageView,
    _$EnrolmentMembershipPageView
  ];

  @override
  final String wireName = r'EnrolmentMembershipPageView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    EnrolmentMembershipPageView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType:
          const FullType(BuiltList, [FullType(EnrolmentMembershipListItem)]),
    );
    yield r'meta';
    yield serializers.serialize(
      object.meta,
      specifiedType: const FullType(EnrolmentMembershipPageMeta),
    );
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType: const FullType(EnrolmentMembershipPageViewPaginationEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    EnrolmentMembershipPageView object, {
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
    required EnrolmentMembershipPageViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'data':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
                BuiltList, [FullType(EnrolmentMembershipListItem)]),
          ) as BuiltList<EnrolmentMembershipListItem>;
          result.data.replace(valueDes);
          break;
        case r'meta':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(EnrolmentMembershipPageMeta),
          ) as EnrolmentMembershipPageMeta;
          result.meta.replace(valueDes);
          break;
        case r'pagination':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(EnrolmentMembershipPageViewPaginationEnum),
          ) as EnrolmentMembershipPageViewPaginationEnum;
          result.pagination = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  EnrolmentMembershipPageView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = EnrolmentMembershipPageViewBuilder();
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

class EnrolmentMembershipPageViewPaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const EnrolmentMembershipPageViewPaginationEnum LIVE_KEYSET =
      _$enrolmentMembershipPageViewPaginationEnum_LIVE_KEYSET;

  static Serializer<EnrolmentMembershipPageViewPaginationEnum> get serializer =>
      _$enrolmentMembershipPageViewPaginationEnumSerializer;

  const EnrolmentMembershipPageViewPaginationEnum._(String name) : super(name);

  static BuiltSet<EnrolmentMembershipPageViewPaginationEnum> get values =>
      _$enrolmentMembershipPageViewPaginationEnumValues;
  static EnrolmentMembershipPageViewPaginationEnum valueOf(String name) =>
      _$enrolmentMembershipPageViewPaginationEnumValueOf(name);
}
