//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/commercial_policy_listed_draft_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/commercial_policy_page_meta_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'commercial_policy_draft_page_dto.g.dart';

/// CommercialPolicyDraftPageDto
///
/// Properties:
/// * [data]
/// * [meta]
@BuiltValue()
abstract class CommercialPolicyDraftPageDto
    implements
        Built<CommercialPolicyDraftPageDto,
            CommercialPolicyDraftPageDtoBuilder> {
  @BuiltValueField(wireName: r'data')
  BuiltList<CommercialPolicyListedDraftDto> get data;

  @BuiltValueField(wireName: r'meta')
  CommercialPolicyPageMetaDto get meta;

  CommercialPolicyDraftPageDto._();

  factory CommercialPolicyDraftPageDto(
          [void updates(CommercialPolicyDraftPageDtoBuilder b)]) =
      _$CommercialPolicyDraftPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CommercialPolicyDraftPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CommercialPolicyDraftPageDto> get serializer =>
      _$CommercialPolicyDraftPageDtoSerializer();
}

class _$CommercialPolicyDraftPageDtoSerializer
    implements PrimitiveSerializer<CommercialPolicyDraftPageDto> {
  @override
  final Iterable<Type> types = const [
    CommercialPolicyDraftPageDto,
    _$CommercialPolicyDraftPageDto
  ];

  @override
  final String wireName = r'CommercialPolicyDraftPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CommercialPolicyDraftPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType:
          const FullType(BuiltList, [FullType(CommercialPolicyListedDraftDto)]),
    );
    yield r'meta';
    yield serializers.serialize(
      object.meta,
      specifiedType: const FullType(CommercialPolicyPageMetaDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CommercialPolicyDraftPageDto object, {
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
    required CommercialPolicyDraftPageDtoBuilder result,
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
                BuiltList, [FullType(CommercialPolicyListedDraftDto)]),
          ) as BuiltList<CommercialPolicyListedDraftDto>;
          result.data.replace(valueDes);
          break;
        case r'meta':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(CommercialPolicyPageMetaDto),
          ) as CommercialPolicyPageMetaDto;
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
  CommercialPolicyDraftPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CommercialPolicyDraftPageDtoBuilder();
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
