//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'privacy_rights_export_withholding_dto.g.dart';

/// PrivacyRightsExportWithholdingDto
///
/// Properties:
/// * [source_] - Source the field comes from
/// * [field] - Field withheld from the copy
/// * [basisRef] - Lawful exemption basis reference (never the field value)
@BuiltValue()
abstract class PrivacyRightsExportWithholdingDto
    implements
        Built<
          PrivacyRightsExportWithholdingDto,
          PrivacyRightsExportWithholdingDtoBuilder
        > {
  /// Source the field comes from
  @BuiltValueField(wireName: r'source')
  String get source_;

  /// Field withheld from the copy
  @BuiltValueField(wireName: r'field')
  String get field;

  /// Lawful exemption basis reference (never the field value)
  @BuiltValueField(wireName: r'basis_ref')
  String get basisRef;

  PrivacyRightsExportWithholdingDto._();

  factory PrivacyRightsExportWithholdingDto([
    void updates(PrivacyRightsExportWithholdingDtoBuilder b),
  ]) = _$PrivacyRightsExportWithholdingDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PrivacyRightsExportWithholdingDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PrivacyRightsExportWithholdingDto> get serializer =>
      _$PrivacyRightsExportWithholdingDtoSerializer();
}

class _$PrivacyRightsExportWithholdingDtoSerializer
    implements PrimitiveSerializer<PrivacyRightsExportWithholdingDto> {
  @override
  final Iterable<Type> types = const [
    PrivacyRightsExportWithholdingDto,
    _$PrivacyRightsExportWithholdingDto,
  ];

  @override
  final String wireName = r'PrivacyRightsExportWithholdingDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PrivacyRightsExportWithholdingDto object, {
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
    PrivacyRightsExportWithholdingDto object, {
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
    required PrivacyRightsExportWithholdingDtoBuilder result,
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
  PrivacyRightsExportWithholdingDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PrivacyRightsExportWithholdingDtoBuilder();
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
