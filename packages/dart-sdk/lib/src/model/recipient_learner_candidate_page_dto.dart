//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/recipient_learner_candidate_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'recipient_learner_candidate_page_dto.g.dart';

/// RecipientLearnerCandidatePageDto
///
/// Properties:
/// * [total]
/// * [limit]
/// * [nextCursor]
/// * [pagination]
/// * [items]
@BuiltValue()
abstract class RecipientLearnerCandidatePageDto
    implements
        Built<RecipientLearnerCandidatePageDto,
            RecipientLearnerCandidatePageDtoBuilder> {
  @BuiltValueField(wireName: r'total')
  num get total;

  @BuiltValueField(wireName: r'limit')
  num get limit;

  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  @BuiltValueField(wireName: r'pagination')
  RecipientLearnerCandidatePageDtoPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  @BuiltValueField(wireName: r'items')
  BuiltList<RecipientLearnerCandidateDto> get items;

  RecipientLearnerCandidatePageDto._();

  factory RecipientLearnerCandidatePageDto(
          [void updates(RecipientLearnerCandidatePageDtoBuilder b)]) =
      _$RecipientLearnerCandidatePageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecipientLearnerCandidatePageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecipientLearnerCandidatePageDto> get serializer =>
      _$RecipientLearnerCandidatePageDtoSerializer();
}

class _$RecipientLearnerCandidatePageDtoSerializer
    implements PrimitiveSerializer<RecipientLearnerCandidatePageDto> {
  @override
  final Iterable<Type> types = const [
    RecipientLearnerCandidatePageDto,
    _$RecipientLearnerCandidatePageDto
  ];

  @override
  final String wireName = r'RecipientLearnerCandidatePageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecipientLearnerCandidatePageDto object, {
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
      specifiedType:
          const FullType(RecipientLearnerCandidatePageDtoPaginationEnum),
    );
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType:
          const FullType(BuiltList, [FullType(RecipientLearnerCandidateDto)]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RecipientLearnerCandidatePageDto object, {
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
    required RecipientLearnerCandidatePageDtoBuilder result,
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
                const FullType(RecipientLearnerCandidatePageDtoPaginationEnum),
          ) as RecipientLearnerCandidatePageDtoPaginationEnum;
          result.pagination = valueDes;
          break;
        case r'items':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
                BuiltList, [FullType(RecipientLearnerCandidateDto)]),
          ) as BuiltList<RecipientLearnerCandidateDto>;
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
  RecipientLearnerCandidatePageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecipientLearnerCandidatePageDtoBuilder();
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

class RecipientLearnerCandidatePageDtoPaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const RecipientLearnerCandidatePageDtoPaginationEnum LIVE_KEYSET =
      _$recipientLearnerCandidatePageDtoPaginationEnum_LIVE_KEYSET;

  static Serializer<RecipientLearnerCandidatePageDtoPaginationEnum>
      get serializer =>
          _$recipientLearnerCandidatePageDtoPaginationEnumSerializer;

  const RecipientLearnerCandidatePageDtoPaginationEnum._(String name)
      : super(name);

  static BuiltSet<RecipientLearnerCandidatePageDtoPaginationEnum> get values =>
      _$recipientLearnerCandidatePageDtoPaginationEnumValues;
  static RecipientLearnerCandidatePageDtoPaginationEnum valueOf(String name) =>
      _$recipientLearnerCandidatePageDtoPaginationEnumValueOf(name);
}
