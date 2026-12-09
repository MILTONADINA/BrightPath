//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'supersede_exam_period_dto.g.dart';

/// SupersedeExamPeriodDto
///
/// Properties:
/// * [windowOpensAt] - Registration window opens (absolute instant, ISO 8601)
/// * [windowClosesAt] - Registration window closes (absolute instant, ISO 8601); must be after opens
/// * [windowStartInclusive] - Whether the opening instant itself is inside the window
/// * [windowEndInclusive] - Whether the closing instant itself is inside the window
/// * [name] - Optional corrected period name
@BuiltValue()
abstract class SupersedeExamPeriodDto
    implements Built<SupersedeExamPeriodDto, SupersedeExamPeriodDtoBuilder> {
  /// Registration window opens (absolute instant, ISO 8601)
  @BuiltValueField(wireName: r'window_opens_at')
  String get windowOpensAt;

  /// Registration window closes (absolute instant, ISO 8601); must be after opens
  @BuiltValueField(wireName: r'window_closes_at')
  String get windowClosesAt;

  /// Whether the opening instant itself is inside the window
  @BuiltValueField(wireName: r'window_start_inclusive')
  bool? get windowStartInclusive;

  /// Whether the closing instant itself is inside the window
  @BuiltValueField(wireName: r'window_end_inclusive')
  bool? get windowEndInclusive;

  /// Optional corrected period name
  @BuiltValueField(wireName: r'name')
  String? get name;

  SupersedeExamPeriodDto._();

  factory SupersedeExamPeriodDto([
    void updates(SupersedeExamPeriodDtoBuilder b),
  ]) = _$SupersedeExamPeriodDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SupersedeExamPeriodDtoBuilder b) => b
    ..windowStartInclusive = true
    ..windowEndInclusive = false;

  @BuiltValueSerializer(custom: true)
  static Serializer<SupersedeExamPeriodDto> get serializer =>
      _$SupersedeExamPeriodDtoSerializer();
}

class _$SupersedeExamPeriodDtoSerializer
    implements PrimitiveSerializer<SupersedeExamPeriodDto> {
  @override
  final Iterable<Type> types = const [
    SupersedeExamPeriodDto,
    _$SupersedeExamPeriodDto,
  ];

  @override
  final String wireName = r'SupersedeExamPeriodDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SupersedeExamPeriodDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'window_opens_at';
    yield serializers.serialize(
      object.windowOpensAt,
      specifiedType: const FullType(String),
    );
    yield r'window_closes_at';
    yield serializers.serialize(
      object.windowClosesAt,
      specifiedType: const FullType(String),
    );
    if (object.windowStartInclusive != null) {
      yield r'window_start_inclusive';
      yield serializers.serialize(
        object.windowStartInclusive,
        specifiedType: const FullType(bool),
      );
    }
    if (object.windowEndInclusive != null) {
      yield r'window_end_inclusive';
      yield serializers.serialize(
        object.windowEndInclusive,
        specifiedType: const FullType(bool),
      );
    }
    if (object.name != null) {
      yield r'name';
      yield serializers.serialize(
        object.name,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    SupersedeExamPeriodDto object, {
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
    required SupersedeExamPeriodDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'window_opens_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.windowOpensAt = valueDes;
          break;
        case r'window_closes_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.windowClosesAt = valueDes;
          break;
        case r'window_start_inclusive':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.windowStartInclusive = valueDes;
          break;
        case r'window_end_inclusive':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.windowEndInclusive = valueDes;
          break;
        case r'name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.name = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SupersedeExamPeriodDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SupersedeExamPeriodDtoBuilder();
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
