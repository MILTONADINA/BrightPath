//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/comm_audience_candidate_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'comm_audience_candidate_page_dto.g.dart';

/// CommAudienceCandidatePageDto
///
/// Properties:
/// * [total]
/// * [limit]
/// * [nextCursor]
/// * [pagination]
/// * [items]
@BuiltValue()
abstract class CommAudienceCandidatePageDto
    implements
        Built<CommAudienceCandidatePageDto,
            CommAudienceCandidatePageDtoBuilder> {
  @BuiltValueField(wireName: r'total')
  num get total;

  @BuiltValueField(wireName: r'limit')
  num get limit;

  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  @BuiltValueField(wireName: r'pagination')
  CommAudienceCandidatePageDtoPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  @BuiltValueField(wireName: r'items')
  BuiltList<CommAudienceCandidateDto> get items;

  CommAudienceCandidatePageDto._();

  factory CommAudienceCandidatePageDto(
          [void updates(CommAudienceCandidatePageDtoBuilder b)]) =
      _$CommAudienceCandidatePageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CommAudienceCandidatePageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CommAudienceCandidatePageDto> get serializer =>
      _$CommAudienceCandidatePageDtoSerializer();
}

class _$CommAudienceCandidatePageDtoSerializer
    implements PrimitiveSerializer<CommAudienceCandidatePageDto> {
  @override
  final Iterable<Type> types = const [
    CommAudienceCandidatePageDto,
    _$CommAudienceCandidatePageDto
  ];

  @override
  final String wireName = r'CommAudienceCandidatePageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CommAudienceCandidatePageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'total';
    yield serializers.serialize(
      object.total,
      specifiedType: const FullType(num),
    );
    yield r'limit';
    yield serializers.serialize(
      object.limit,
      specifiedType: const FullType(num),
    );
    yield r'next_cursor';
    yield object.nextCursor == null
        ? null
        : serializers.serialize(
            object.nextCursor,
            specifiedType: const FullType.nullable(String),
          );
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType: const FullType(CommAudienceCandidatePageDtoPaginationEnum),
    );
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType:
          const FullType(BuiltList, [FullType(CommAudienceCandidateDto)]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CommAudienceCandidatePageDto object, {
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
    required CommAudienceCandidatePageDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'total':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.total = valueDes;
          break;
        case r'limit':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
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
        case r'pagination':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(CommAudienceCandidatePageDtoPaginationEnum),
          ) as CommAudienceCandidatePageDtoPaginationEnum;
          result.pagination = valueDes;
          break;
        case r'items':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(BuiltList, [FullType(CommAudienceCandidateDto)]),
          ) as BuiltList<CommAudienceCandidateDto>;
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
  CommAudienceCandidatePageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CommAudienceCandidatePageDtoBuilder();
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

class CommAudienceCandidatePageDtoPaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const CommAudienceCandidatePageDtoPaginationEnum LIVE_KEYSET =
      _$commAudienceCandidatePageDtoPaginationEnum_LIVE_KEYSET;

  static Serializer<CommAudienceCandidatePageDtoPaginationEnum>
      get serializer => _$commAudienceCandidatePageDtoPaginationEnumSerializer;

  const CommAudienceCandidatePageDtoPaginationEnum._(String name) : super(name);

  static BuiltSet<CommAudienceCandidatePageDtoPaginationEnum> get values =>
      _$commAudienceCandidatePageDtoPaginationEnumValues;
  static CommAudienceCandidatePageDtoPaginationEnum valueOf(String name) =>
      _$commAudienceCandidatePageDtoPaginationEnumValueOf(name);
}
