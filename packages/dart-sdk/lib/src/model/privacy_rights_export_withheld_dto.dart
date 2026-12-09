//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'privacy_rights_export_withheld_dto.g.dart';

/// PrivacyRightsExportWithheldDto
///
/// Properties:
/// * [source_]
/// * [field]
/// * [basisRef]
@BuiltValue()
abstract class PrivacyRightsExportWithheldDto
    implements
        Built<
          PrivacyRightsExportWithheldDto,
          PrivacyRightsExportWithheldDtoBuilder
        > {
  @BuiltValueField(wireName: r'source')
  String get source_;

  @BuiltValueField(wireName: r'field')
  String get field;

  @BuiltValueField(wireName: r'basis_ref')
  String get basisRef;

  PrivacyRightsExportWithheldDto._();

  factory PrivacyRightsExportWithheldDto([
    void updates(PrivacyRightsExportWithheldDtoBuilder b),
  ]) = _$PrivacyRightsExportWithheldDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PrivacyRightsExportWithheldDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PrivacyRightsExportWithheldDto> get serializer =>
      _$PrivacyRightsExportWithheldDtoSerializer();
}

class _$PrivacyRightsExportWithheldDtoSerializer
    implements PrimitiveSerializer<PrivacyRightsExportWithheldDto> {
  @override
  final Iterable<Type> types = const [
    PrivacyRightsExportWithheldDto,
    _$PrivacyRightsExportWithheldDto,
  ];

  @override
  final String wireName = r'PrivacyRightsExportWithheldDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PrivacyRightsExportWithheldDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'source';
    yield serializers.serialize(
      object.source_,
      specifiedType: const FullType(String),
    );
    yield r'field';
    yield serializers.serialize(
      object.field,
      specifiedType: const FullType(String),
    );
    yield r'basis_ref';
    yield serializers.serialize(
      object.basisRef,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PrivacyRightsExportWithheldDto object, {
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
    required PrivacyRightsExportWithheldDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'source':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.source_ = valueDes;
          break;
        case r'field':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.field = valueDes;
          break;
        case r'basis_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.basisRef = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PrivacyRightsExportWithheldDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PrivacyRightsExportWithheldDtoBuilder();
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
