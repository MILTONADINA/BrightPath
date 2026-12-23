//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/locale_policy_jurisdiction_draft_dto.dart';
import 'package:brightpath_api/src/model/locale_policy_page_meta_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'locale_policy_jurisdiction_draft_page_dto.g.dart';

/// LocalePolicyJurisdictionDraftPageDto
///
/// Properties:
/// * [data]
/// * [meta]
@BuiltValue()
abstract class LocalePolicyJurisdictionDraftPageDto
    implements
        Built<LocalePolicyJurisdictionDraftPageDto,
            LocalePolicyJurisdictionDraftPageDtoBuilder> {
  @BuiltValueField(wireName: r'data')
  BuiltList<LocalePolicyJurisdictionDraftDto> get data;

  @BuiltValueField(wireName: r'meta')
  LocalePolicyPageMetaDto get meta;

  LocalePolicyJurisdictionDraftPageDto._();

  factory LocalePolicyJurisdictionDraftPageDto(
          [void updates(LocalePolicyJurisdictionDraftPageDtoBuilder b)]) =
      _$LocalePolicyJurisdictionDraftPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LocalePolicyJurisdictionDraftPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LocalePolicyJurisdictionDraftPageDto> get serializer =>
      _$LocalePolicyJurisdictionDraftPageDtoSerializer();
}

class _$LocalePolicyJurisdictionDraftPageDtoSerializer
    implements PrimitiveSerializer<LocalePolicyJurisdictionDraftPageDto> {
  @override
  final Iterable<Type> types = const [
    LocalePolicyJurisdictionDraftPageDto,
    _$LocalePolicyJurisdictionDraftPageDto
  ];

  @override
  final String wireName = r'LocalePolicyJurisdictionDraftPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LocalePolicyJurisdictionDraftPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(
          BuiltList, [FullType(LocalePolicyJurisdictionDraftDto)]),
    );
    yield r'meta';
    yield serializers.serialize(
      object.meta,
      specifiedType: const FullType(LocalePolicyPageMetaDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LocalePolicyJurisdictionDraftPageDto object, {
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
    required LocalePolicyJurisdictionDraftPageDtoBuilder result,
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
                BuiltList, [FullType(LocalePolicyJurisdictionDraftDto)]),
          ) as BuiltList<LocalePolicyJurisdictionDraftDto>;
          result.data.replace(valueDes);
          break;
        case r'meta':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(LocalePolicyPageMetaDto),
          ) as LocalePolicyPageMetaDto;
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
  LocalePolicyJurisdictionDraftPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LocalePolicyJurisdictionDraftPageDtoBuilder();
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
