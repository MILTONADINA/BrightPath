//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/recruitment_public_requisition_item_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'recruitment_public_requisition_page_dto.g.dart';

/// RecruitmentPublicRequisitionPageDto
///
/// Properties:
/// * [data]
/// * [hasMore]
/// * [nextAfter]
@BuiltValue()
abstract class RecruitmentPublicRequisitionPageDto
    implements
        Built<
          RecruitmentPublicRequisitionPageDto,
          RecruitmentPublicRequisitionPageDtoBuilder
        > {
  @BuiltValueField(wireName: r'data')
  BuiltList<RecruitmentPublicRequisitionItemDto> get data;

  @BuiltValueField(wireName: r'has_more')
  bool get hasMore;

  @BuiltValueField(wireName: r'next_after')
  String? get nextAfter;

  RecruitmentPublicRequisitionPageDto._();

  factory RecruitmentPublicRequisitionPageDto([
    void updates(RecruitmentPublicRequisitionPageDtoBuilder b),
  ]) = _$RecruitmentPublicRequisitionPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecruitmentPublicRequisitionPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecruitmentPublicRequisitionPageDto> get serializer =>
      _$RecruitmentPublicRequisitionPageDtoSerializer();
}

class _$RecruitmentPublicRequisitionPageDtoSerializer
    implements PrimitiveSerializer<RecruitmentPublicRequisitionPageDto> {
  @override
  final Iterable<Type> types = const [
    RecruitmentPublicRequisitionPageDto,
    _$RecruitmentPublicRequisitionPageDto,
  ];

  @override
  final String wireName = r'RecruitmentPublicRequisitionPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecruitmentPublicRequisitionPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [
        FullType(RecruitmentPublicRequisitionItemDto),
      ]),
    );
    yield r'has_more';
    yield serializers.serialize(
      object.hasMore,
      specifiedType: const FullType(bool),
    );
    if (object.nextAfter != null) {
      yield r'next_after';
      yield serializers.serialize(
        object.nextAfter,
        specifiedType: const FullType.nullable(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    RecruitmentPublicRequisitionPageDto object, {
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
    required RecruitmentPublicRequisitionPageDtoBuilder result,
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
                      FullType(RecruitmentPublicRequisitionItemDto),
                    ]),
                  )
                  as BuiltList<RecruitmentPublicRequisitionItemDto>;
          result.data.replace(valueDes);
          break;
        case r'has_more':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.hasMore = valueDes;
          break;
        case r'next_after':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.nextAfter = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RecruitmentPublicRequisitionPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecruitmentPublicRequisitionPageDtoBuilder();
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
