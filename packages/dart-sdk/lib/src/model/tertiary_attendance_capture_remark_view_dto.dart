//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_attendance_capture_remark_view_dto.g.dart';

/// TertiaryAttendanceCaptureRemarkViewDto
///
/// Properties:
/// * [purpose]
/// * [audience]
/// * [text]
/// * [version]
/// * [retentionDays] - Approved retention for this purpose, in days
/// * [authorId] - Attributable author of this version
@BuiltValue()
abstract class TertiaryAttendanceCaptureRemarkViewDto
    implements
        Built<
          TertiaryAttendanceCaptureRemarkViewDto,
          TertiaryAttendanceCaptureRemarkViewDtoBuilder
        > {
  @BuiltValueField(wireName: r'purpose')
  String get purpose;

  @BuiltValueField(wireName: r'audience')
  String get audience;

  @BuiltValueField(wireName: r'text')
  String get text;

  @BuiltValueField(wireName: r'version')
  num get version;

  /// Approved retention for this purpose, in days
  @BuiltValueField(wireName: r'retention_days')
  num get retentionDays;

  /// Attributable author of this version
  @BuiltValueField(wireName: r'author_id')
  String get authorId;

  TertiaryAttendanceCaptureRemarkViewDto._();

  factory TertiaryAttendanceCaptureRemarkViewDto([
    void updates(TertiaryAttendanceCaptureRemarkViewDtoBuilder b),
  ]) = _$TertiaryAttendanceCaptureRemarkViewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TertiaryAttendanceCaptureRemarkViewDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryAttendanceCaptureRemarkViewDto> get serializer =>
      _$TertiaryAttendanceCaptureRemarkViewDtoSerializer();
}

class _$TertiaryAttendanceCaptureRemarkViewDtoSerializer
    implements PrimitiveSerializer<TertiaryAttendanceCaptureRemarkViewDto> {
  @override
  final Iterable<Type> types = const [
    TertiaryAttendanceCaptureRemarkViewDto,
    _$TertiaryAttendanceCaptureRemarkViewDto,
  ];

  @override
  final String wireName = r'TertiaryAttendanceCaptureRemarkViewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryAttendanceCaptureRemarkViewDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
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
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(num),
    );
    yield r'retention_days';
    yield serializers.serialize(
      object.retentionDays,
      specifiedType: const FullType(num),
    );
    yield r'author_id';
    yield serializers.serialize(
      object.authorId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TertiaryAttendanceCaptureRemarkViewDto object, {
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
    required TertiaryAttendanceCaptureRemarkViewDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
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
        case r'version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.version = valueDes;
          break;
        case r'retention_days':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.retentionDays = valueDes;
          break;
        case r'author_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.authorId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TertiaryAttendanceCaptureRemarkViewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TertiaryAttendanceCaptureRemarkViewDtoBuilder();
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
