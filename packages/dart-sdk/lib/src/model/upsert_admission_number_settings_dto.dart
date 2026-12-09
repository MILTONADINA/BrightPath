//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'upsert_admission_number_settings_dto.g.dart';

/// UpsertAdmissionNumberSettingsDto
///
/// Properties:
/// * [prefix] - Admission number prefix
/// * [suffix] - Admission number suffix
/// * [startNumber] - Starting number for the sequence
/// * [currentNumber] - Current number in the sequence
/// * [padding] - Zero-padding length
/// * [format] - Format template string
@BuiltValue()
abstract class UpsertAdmissionNumberSettingsDto
    implements
        Built<
          UpsertAdmissionNumberSettingsDto,
          UpsertAdmissionNumberSettingsDtoBuilder
        > {
  /// Admission number prefix
  @BuiltValueField(wireName: r'prefix')
  String? get prefix;

  /// Admission number suffix
  @BuiltValueField(wireName: r'suffix')
  String? get suffix;

  /// Starting number for the sequence
  @BuiltValueField(wireName: r'start_number')
  num? get startNumber;

  /// Current number in the sequence
  @BuiltValueField(wireName: r'current_number')
  num? get currentNumber;

  /// Zero-padding length
  @BuiltValueField(wireName: r'padding')
  num? get padding;

  /// Format template string
  @BuiltValueField(wireName: r'format')
  String? get format;

  UpsertAdmissionNumberSettingsDto._();

  factory UpsertAdmissionNumberSettingsDto([
    void updates(UpsertAdmissionNumberSettingsDtoBuilder b),
  ]) = _$UpsertAdmissionNumberSettingsDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UpsertAdmissionNumberSettingsDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UpsertAdmissionNumberSettingsDto> get serializer =>
      _$UpsertAdmissionNumberSettingsDtoSerializer();
}

class _$UpsertAdmissionNumberSettingsDtoSerializer
    implements PrimitiveSerializer<UpsertAdmissionNumberSettingsDto> {
  @override
  final Iterable<Type> types = const [
    UpsertAdmissionNumberSettingsDto,
    _$UpsertAdmissionNumberSettingsDto,
  ];

  @override
  final String wireName = r'UpsertAdmissionNumberSettingsDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UpsertAdmissionNumberSettingsDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.prefix != null) {
      yield r'prefix';
      yield serializers.serialize(
        object.prefix,
        specifiedType: const FullType(String),
      );
    }
    if (object.suffix != null) {
      yield r'suffix';
      yield serializers.serialize(
        object.suffix,
        specifiedType: const FullType(String),
      );
    }
    if (object.startNumber != null) {
      yield r'start_number';
      yield serializers.serialize(
        object.startNumber,
        specifiedType: const FullType(num),
      );
    }
    if (object.currentNumber != null) {
      yield r'current_number';
      yield serializers.serialize(
        object.currentNumber,
        specifiedType: const FullType(num),
      );
    }
    if (object.padding != null) {
      yield r'padding';
      yield serializers.serialize(
        object.padding,
        specifiedType: const FullType(num),
      );
    }
    if (object.format != null) {
      yield r'format';
      yield serializers.serialize(
        object.format,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    UpsertAdmissionNumberSettingsDto object, {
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
    required UpsertAdmissionNumberSettingsDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'prefix':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.prefix = valueDes;
          break;
        case r'suffix':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.suffix = valueDes;
          break;
        case r'start_number':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.startNumber = valueDes;
          break;
        case r'current_number':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.currentNumber = valueDes;
          break;
        case r'padding':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.padding = valueDes;
          break;
        case r'format':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.format = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UpsertAdmissionNumberSettingsDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UpsertAdmissionNumberSettingsDtoBuilder();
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
