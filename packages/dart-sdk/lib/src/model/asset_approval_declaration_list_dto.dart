//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/asset_approval_declaration_record_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/asset_policy_list_meta_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'asset_approval_declaration_list_dto.g.dart';

/// AssetApprovalDeclarationListDto
///
/// Properties:
/// * [data]
/// * [meta]
@BuiltValue()
abstract class AssetApprovalDeclarationListDto
    implements
        Built<
          AssetApprovalDeclarationListDto,
          AssetApprovalDeclarationListDtoBuilder
        > {
  @BuiltValueField(wireName: r'data')
  BuiltList<AssetApprovalDeclarationRecordDto> get data;

  @BuiltValueField(wireName: r'meta')
  AssetPolicyListMetaDto get meta;

  AssetApprovalDeclarationListDto._();

  factory AssetApprovalDeclarationListDto([
    void updates(AssetApprovalDeclarationListDtoBuilder b),
  ]) = _$AssetApprovalDeclarationListDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssetApprovalDeclarationListDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssetApprovalDeclarationListDto> get serializer =>
      _$AssetApprovalDeclarationListDtoSerializer();
}

class _$AssetApprovalDeclarationListDtoSerializer
    implements PrimitiveSerializer<AssetApprovalDeclarationListDto> {
  @override
  final Iterable<Type> types = const [
    AssetApprovalDeclarationListDto,
    _$AssetApprovalDeclarationListDto,
  ];

  @override
  final String wireName = r'AssetApprovalDeclarationListDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssetApprovalDeclarationListDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [
        FullType(AssetApprovalDeclarationRecordDto),
      ]),
    );
    yield r'meta';
    yield serializers.serialize(
      object.meta,
      specifiedType: const FullType(AssetPolicyListMetaDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AssetApprovalDeclarationListDto object, {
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
    required AssetApprovalDeclarationListDtoBuilder result,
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
                      FullType(AssetApprovalDeclarationRecordDto),
                    ]),
                  )
                  as BuiltList<AssetApprovalDeclarationRecordDto>;
          result.data.replace(valueDes);
          break;
        case r'meta':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(AssetPolicyListMetaDto),
                  )
                  as AssetPolicyListMetaDto;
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
  AssetApprovalDeclarationListDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssetApprovalDeclarationListDtoBuilder();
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
