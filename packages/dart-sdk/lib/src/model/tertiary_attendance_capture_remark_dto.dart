//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_attendance_capture_remark_dto.g.dart';

/// TertiaryAttendanceCaptureRemarkDto
///
/// Properties:
/// * [organizationId] - ADR-006 leaf school of the record
/// * [purpose] - Approved purpose class
/// * [audience] - Approved audience class
/// * [text] - Minimum necessary remark text
/// * [priorVersion] - Current remark version the writer saw; null when no remark exists yet
/// * [intentId]
@BuiltValue()
abstract class TertiaryAttendanceCaptureRemarkDto
    implements
        Built<
          TertiaryAttendanceCaptureRemarkDto,
          TertiaryAttendanceCaptureRemarkDtoBuilder
        > {
  /// ADR-006 leaf school of the record
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  /// Approved purpose class
  @BuiltValueField(wireName: r'purpose')
  String get purpose;

  /// Approved audience class
  @BuiltValueField(wireName: r'audience')
  String get audience;

  /// Minimum necessary remark text
  @BuiltValueField(wireName: r'text')
  String get text;

  /// Current remark version the writer saw; null when no remark exists yet
  @BuiltValueField(wireName: r'prior_version')
  num? get priorVersion;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  TertiaryAttendanceCaptureRemarkDto._();

  factory TertiaryAttendanceCaptureRemarkDto([
    void updates(TertiaryAttendanceCaptureRemarkDtoBuilder b),
  ]) = _$TertiaryAttendanceCaptureRemarkDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TertiaryAttendanceCaptureRemarkDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryAttendanceCaptureRemarkDto> get serializer =>
      _$TertiaryAttendanceCaptureRemarkDtoSerializer();
}

class _$TertiaryAttendanceCaptureRemarkDtoSerializer
    implements PrimitiveSerializer<TertiaryAttendanceCaptureRemarkDto> {
  @override
  final Iterable<Type> types = const [
    TertiaryAttendanceCaptureRemarkDto,
    _$TertiaryAttendanceCaptureRemarkDto,
  ];

  @override
  final String wireName = r'TertiaryAttendanceCaptureRemarkDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryAttendanceCaptureRemarkDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'purpose';
    yield serializers.serialize(
      object.purpose,
      specifiedType: const FullType(String),
    );
    yield r'audience';
    yield serializers.serialize(
      object.audience,
      specifiedType: const FullType(String),
    );
    yield r'text';
    yield serializers.serialize(
      object.text,
      specifiedType: const FullType(String),
    );
    yield r'prior_version';
    yield object.priorVersion == null
        ? null
        : serializers.serialize(
            object.priorVersion,
            specifiedType: const FullType.nullable(num),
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
    TertiaryAttendanceCaptureRemarkDto object, {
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
    required TertiaryAttendanceCaptureRemarkDtoBuilder result,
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
        case r'purpose':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.purpose = valueDes;
          break;
        case r'audience':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.audience = valueDes;
          break;
        case r'text':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.text = valueDes;
          break;
        case r'prior_version':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(num),
                  )
                  as num?;
          if (valueDes == null) continue;
          result.priorVersion = valueDes;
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
  TertiaryAttendanceCaptureRemarkDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TertiaryAttendanceCaptureRemarkDtoBuilder();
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
