//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/asset_approval_declaration_record_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'asset_approval_declaration_result_dto.g.dart';

/// AssetApprovalDeclarationResultDto
///
/// Properties:
/// * [declaration]
/// * [replayed] - True when an earlier intent_id was replayed
@BuiltValue()
abstract class AssetApprovalDeclarationResultDto
    implements
        Built<
          AssetApprovalDeclarationResultDto,
          AssetApprovalDeclarationResultDtoBuilder
        > {
  @BuiltValueField(wireName: r'declaration')
  AssetApprovalDeclarationRecordDto get declaration;

  /// True when an earlier intent_id was replayed
  @BuiltValueField(wireName: r'replayed')
  bool get replayed;

  AssetApprovalDeclarationResultDto._();

  factory AssetApprovalDeclarationResultDto([
    void updates(AssetApprovalDeclarationResultDtoBuilder b),
  ]) = _$AssetApprovalDeclarationResultDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssetApprovalDeclarationResultDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssetApprovalDeclarationResultDto> get serializer =>
      _$AssetApprovalDeclarationResultDtoSerializer();
}

class _$AssetApprovalDeclarationResultDtoSerializer
    implements PrimitiveSerializer<AssetApprovalDeclarationResultDto> {
  @override
  final Iterable<Type> types = const [
    AssetApprovalDeclarationResultDto,
    _$AssetApprovalDeclarationResultDto,
  ];

  @override
  final String wireName = r'AssetApprovalDeclarationResultDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssetApprovalDeclarationResultDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'declaration';
    yield serializers.serialize(
      object.declaration,
      specifiedType: const FullType(AssetApprovalDeclarationRecordDto),
    );
    yield r'replayed';
    yield serializers.serialize(
      object.replayed,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AssetApprovalDeclarationResultDto object, {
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
    required AssetApprovalDeclarationResultDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'declaration':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AssetApprovalDeclarationRecordDto,
                    ),
                  )
                  as AssetApprovalDeclarationRecordDto;
          result.declaration.replace(valueDes);
          break;
        case r'replayed':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.replayed = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AssetApprovalDeclarationResultDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssetApprovalDeclarationResultDtoBuilder();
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
