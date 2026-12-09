//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/academic_publication_review_queue_item_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/academic_publication_review_policy_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'academic_publication_review_queue_page_dto.g.dart';

/// AcademicPublicationReviewQueuePageDto
///
/// Properties:
/// * [policy]
/// * [items]
/// * [pagination]
/// * [nextCursor]
@BuiltValue()
abstract class AcademicPublicationReviewQueuePageDto
    implements
        Built<
          AcademicPublicationReviewQueuePageDto,
          AcademicPublicationReviewQueuePageDtoBuilder
        > {
  @BuiltValueField(wireName: r'policy')
  AcademicPublicationReviewPolicyDto? get policy;

  @BuiltValueField(wireName: r'items')
  BuiltList<AcademicPublicationReviewQueueItemDto> get items;

  @BuiltValueField(wireName: r'pagination')
  AcademicPublicationReviewQueuePageDtoPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  AcademicPublicationReviewQueuePageDto._();

  factory AcademicPublicationReviewQueuePageDto([
    void updates(AcademicPublicationReviewQueuePageDtoBuilder b),
  ]) = _$AcademicPublicationReviewQueuePageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AcademicPublicationReviewQueuePageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AcademicPublicationReviewQueuePageDto> get serializer =>
      _$AcademicPublicationReviewQueuePageDtoSerializer();
}

class _$AcademicPublicationReviewQueuePageDtoSerializer
    implements PrimitiveSerializer<AcademicPublicationReviewQueuePageDto> {
  @override
  final Iterable<Type> types = const [
    AcademicPublicationReviewQueuePageDto,
    _$AcademicPublicationReviewQueuePageDto,
  ];

  @override
  final String wireName = r'AcademicPublicationReviewQueuePageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AcademicPublicationReviewQueuePageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'policy';
    yield object.policy == null
        ? null
        : serializers.serialize(
            object.policy,
            specifiedType: const FullType.nullable(
              AcademicPublicationReviewPolicyDto,
            ),
          );
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType: const FullType(BuiltList, [
        FullType(AcademicPublicationReviewQueueItemDto),
      ]),
    );
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType: const FullType(
        AcademicPublicationReviewQueuePageDtoPaginationEnum,
      ),
    );
    yield r'next_cursor';
    yield object.nextCursor == null
        ? null
        : serializers.serialize(
            object.nextCursor,
            specifiedType: const FullType.nullable(String),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    AcademicPublicationReviewQueuePageDto object, {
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
    required AcademicPublicationReviewQueuePageDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'policy':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      AcademicPublicationReviewPolicyDto,
                    ),
                  )
                  as AcademicPublicationReviewPolicyDto?;
          if (valueDes == null) continue;
          result.policy.replace(valueDes);
          break;
        case r'items':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(AcademicPublicationReviewQueueItemDto),
                    ]),
                  )
                  as BuiltList<AcademicPublicationReviewQueueItemDto>;
          result.items.replace(valueDes);
          break;
        case r'pagination':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AcademicPublicationReviewQueuePageDtoPaginationEnum,
                    ),
                  )
                  as AcademicPublicationReviewQueuePageDtoPaginationEnum;
          result.pagination = valueDes;
          break;
        case r'next_cursor':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.nextCursor = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AcademicPublicationReviewQueuePageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AcademicPublicationReviewQueuePageDtoBuilder();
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

class AcademicPublicationReviewQueuePageDtoPaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const AcademicPublicationReviewQueuePageDtoPaginationEnum LIVE_KEYSET =
      _$academicPublicationReviewQueuePageDtoPaginationEnum_LIVE_KEYSET;

  static Serializer<AcademicPublicationReviewQueuePageDtoPaginationEnum>
  get serializer =>
      _$academicPublicationReviewQueuePageDtoPaginationEnumSerializer;

  const AcademicPublicationReviewQueuePageDtoPaginationEnum._(String name)
    : super(name);

  static BuiltSet<AcademicPublicationReviewQueuePageDtoPaginationEnum>
  get values => _$academicPublicationReviewQueuePageDtoPaginationEnumValues;
  static AcademicPublicationReviewQueuePageDtoPaginationEnum valueOf(
    String name,
  ) => _$academicPublicationReviewQueuePageDtoPaginationEnumValueOf(name);
}
