//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'file_issuance_confirm_dto.g.dart';

/// FileIssuanceConfirmDto
///
/// Properties:
/// * [organizationId] - Operational school leaf
/// * [intentId] - Stable client intent (FR-016)
@BuiltValue()
abstract class FileIssuanceConfirmDto
    implements Built<FileIssuanceConfirmDto, FileIssuanceConfirmDtoBuilder> {
  /// Operational school leaf
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  /// Stable client intent (FR-016)
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  FileIssuanceConfirmDto._();

  factory FileIssuanceConfirmDto([
    void updates(FileIssuanceConfirmDtoBuilder b),
  ]) = _$FileIssuanceConfirmDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(FileIssuanceConfirmDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<FileIssuanceConfirmDto> get serializer =>
      _$FileIssuanceConfirmDtoSerializer();
}

class _$FileIssuanceConfirmDtoSerializer
    implements PrimitiveSerializer<FileIssuanceConfirmDto> {
  @override
  final Iterable<Type> types = const [
    FileIssuanceConfirmDto,
    _$FileIssuanceConfirmDto,
  ];

  @override
  final String wireName = r'FileIssuanceConfirmDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    FileIssuanceConfirmDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    FileIssuanceConfirmDto object, {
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
    required FileIssuanceConfirmDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
          break;
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  FileIssuanceConfirmDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = FileIssuanceConfirmDtoBuilder();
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
