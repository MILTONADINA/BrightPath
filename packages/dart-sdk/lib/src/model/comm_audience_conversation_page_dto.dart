//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/comm_audience_conversation_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'comm_audience_conversation_page_dto.g.dart';

/// CommAudienceConversationPageDto
///
/// Properties:
/// * [total]
/// * [limit]
/// * [nextCursor]
/// * [pagination]
/// * [items]
@BuiltValue()
abstract class CommAudienceConversationPageDto
    implements
        Built<CommAudienceConversationPageDto,
            CommAudienceConversationPageDtoBuilder> {
  @BuiltValueField(wireName: r'total')
  num get total;

  @BuiltValueField(wireName: r'limit')
  num get limit;

  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  @BuiltValueField(wireName: r'pagination')
  CommAudienceConversationPageDtoPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  @BuiltValueField(wireName: r'items')
  BuiltList<CommAudienceConversationDto> get items;

  CommAudienceConversationPageDto._();

  factory CommAudienceConversationPageDto(
          [void updates(CommAudienceConversationPageDtoBuilder b)]) =
      _$CommAudienceConversationPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CommAudienceConversationPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CommAudienceConversationPageDto> get serializer =>
      _$CommAudienceConversationPageDtoSerializer();
}

class _$CommAudienceConversationPageDtoSerializer
    implements PrimitiveSerializer<CommAudienceConversationPageDto> {
  @override
  final Iterable<Type> types = const [
    CommAudienceConversationPageDto,
    _$CommAudienceConversationPageDto
  ];

  @override
  final String wireName = r'CommAudienceConversationPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CommAudienceConversationPageDto object, {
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
          const FullType(CommAudienceConversationPageDtoPaginationEnum),
    );
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType:
          const FullType(BuiltList, [FullType(CommAudienceConversationDto)]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CommAudienceConversationPageDto object, {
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
    required CommAudienceConversationPageDtoBuilder result,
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
                const FullType(CommAudienceConversationPageDtoPaginationEnum),
          ) as CommAudienceConversationPageDtoPaginationEnum;
          result.pagination = valueDes;
          break;
        case r'items':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
                BuiltList, [FullType(CommAudienceConversationDto)]),
          ) as BuiltList<CommAudienceConversationDto>;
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
  CommAudienceConversationPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CommAudienceConversationPageDtoBuilder();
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

class CommAudienceConversationPageDtoPaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const CommAudienceConversationPageDtoPaginationEnum LIVE_KEYSET =
      _$commAudienceConversationPageDtoPaginationEnum_LIVE_KEYSET;

  static Serializer<CommAudienceConversationPageDtoPaginationEnum>
      get serializer =>
          _$commAudienceConversationPageDtoPaginationEnumSerializer;

  const CommAudienceConversationPageDtoPaginationEnum._(String name)
      : super(name);

  static BuiltSet<CommAudienceConversationPageDtoPaginationEnum> get values =>
      _$commAudienceConversationPageDtoPaginationEnumValues;
  static CommAudienceConversationPageDtoPaginationEnum valueOf(String name) =>
      _$commAudienceConversationPageDtoPaginationEnumValueOf(name);
}
