//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'payroll_bank_export_file_response_dto.g.dart';

/// PayrollBankExportFileResponseDto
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
/// * [bytes] - Bank file bytes (text/csv content)
@BuiltValue()
abstract class PayrollBankExportFileResponseDto
    implements
        Built<
          PayrollBankExportFileResponseDto,
          PayrollBankExportFileResponseDtoBuilder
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

  /// Bank file bytes (text/csv content)
  @BuiltValueField(wireName: r'bytes')
  String get bytes;

  PayrollBankExportFileResponseDto._();

  factory PayrollBankExportFileResponseDto([
    void updates(PayrollBankExportFileResponseDtoBuilder b),
  ]) = _$PayrollBankExportFileResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PayrollBankExportFileResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PayrollBankExportFileResponseDto> get serializer =>
      _$PayrollBankExportFileResponseDtoSerializer();
}

class _$PayrollBankExportFileResponseDtoSerializer
    implements PrimitiveSerializer<PayrollBankExportFileResponseDto> {
  @override
  final Iterable<Type> types = const [
    PayrollBankExportFileResponseDto,
    _$PayrollBankExportFileResponseDto,
  ];

  @override
  final String wireName = r'PayrollBankExportFileResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PayrollBankExportFileResponseDto object, {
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
    yield r'bytes';
    yield serializers.serialize(
      object.bytes,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PayrollBankExportFileResponseDto object, {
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
    required PayrollBankExportFileResponseDtoBuilder result,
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
        case r'bytes':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.bytes = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PayrollBankExportFileResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PayrollBankExportFileResponseDtoBuilder();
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
