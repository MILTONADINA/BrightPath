//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'payroll_bank_export_metadata_response_dto.g.dart';

/// PayrollBankExportMetadataResponseDto
///
/// Properties:
/// * [exportId]
/// * [runId]
/// * [runVersion]
/// * [purpose]
/// * [currency]
/// * [employeeCount]
/// * [contentDigest]
/// * [fileRef] - NestJS file-capability reference; null until a file capability is admitted (bytes are retrieved through this API only)
/// * [notice]
@BuiltValue()
abstract class PayrollBankExportMetadataResponseDto
    implements
        Built<
          PayrollBankExportMetadataResponseDto,
          PayrollBankExportMetadataResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'exportId')
  String get exportId;

  @BuiltValueField(wireName: r'runId')
  String get runId;

  @BuiltValueField(wireName: r'runVersion')
  num get runVersion;

  @BuiltValueField(wireName: r'purpose')
  String get purpose;

  @BuiltValueField(wireName: r'currency')
  String get currency;

  @BuiltValueField(wireName: r'employeeCount')
  num get employeeCount;

  @BuiltValueField(wireName: r'contentDigest')
  String get contentDigest;

  /// NestJS file-capability reference; null until a file capability is admitted (bytes are retrieved through this API only)
  @BuiltValueField(wireName: r'fileRef')
  String? get fileRef;

  @BuiltValueField(wireName: r'notice')
  String get notice;

  PayrollBankExportMetadataResponseDto._();

  factory PayrollBankExportMetadataResponseDto([
    void updates(PayrollBankExportMetadataResponseDtoBuilder b),
  ]) = _$PayrollBankExportMetadataResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PayrollBankExportMetadataResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PayrollBankExportMetadataResponseDto> get serializer =>
      _$PayrollBankExportMetadataResponseDtoSerializer();
}

class _$PayrollBankExportMetadataResponseDtoSerializer
    implements PrimitiveSerializer<PayrollBankExportMetadataResponseDto> {
  @override
  final Iterable<Type> types = const [
    PayrollBankExportMetadataResponseDto,
    _$PayrollBankExportMetadataResponseDto,
  ];

  @override
  final String wireName = r'PayrollBankExportMetadataResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PayrollBankExportMetadataResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'exportId';
    yield serializers.serialize(
      object.exportId,
      specifiedType: const FullType(String),
    );
    yield r'runId';
    yield serializers.serialize(
      object.runId,
      specifiedType: const FullType(String),
    );
    yield r'runVersion';
    yield serializers.serialize(
      object.runVersion,
      specifiedType: const FullType(num),
    );
    yield r'purpose';
    yield serializers.serialize(
      object.purpose,
      specifiedType: const FullType(String),
    );
    yield r'currency';
    yield serializers.serialize(
      object.currency,
      specifiedType: const FullType(String),
    );
    yield r'employeeCount';
    yield serializers.serialize(
      object.employeeCount,
      specifiedType: const FullType(num),
    );
    yield r'contentDigest';
    yield serializers.serialize(
      object.contentDigest,
      specifiedType: const FullType(String),
    );
    yield r'fileRef';
    yield object.fileRef == null
        ? null
        : serializers.serialize(
            object.fileRef,
            specifiedType: const FullType.nullable(String),
          );
    yield r'notice';
    yield serializers.serialize(
      object.notice,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PayrollBankExportMetadataResponseDto object, {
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
    required PayrollBankExportMetadataResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'exportId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.exportId = valueDes;
          break;
        case r'runId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.runId = valueDes;
          break;
        case r'runVersion':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.runVersion = valueDes;
          break;
        case r'purpose':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.purpose = valueDes;
          break;
        case r'currency':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.currency = valueDes;
          break;
        case r'employeeCount':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.employeeCount = valueDes;
          break;
        case r'contentDigest':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.contentDigest = valueDes;
          break;
        case r'fileRef':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.fileRef = valueDes;
          break;
        case r'notice':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.notice = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PayrollBankExportMetadataResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PayrollBankExportMetadataResponseDtoBuilder();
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
