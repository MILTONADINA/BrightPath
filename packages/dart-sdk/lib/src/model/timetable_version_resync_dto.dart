//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'timetable_version_resync_dto.g.dart';

/// TimetableVersionResyncDto
///
/// Properties:
/// * [required_] - A scoped full resync is required
/// * [reason]
/// * [pointerVersion]
@BuiltValue()
abstract class TimetableVersionResyncDto
    implements
        Built<TimetableVersionResyncDto, TimetableVersionResyncDtoBuilder> {
  /// A scoped full resync is required
  @BuiltValueField(wireName: r'required')
  bool get required_;

  @BuiltValueField(wireName: r'reason')
  TimetableVersionResyncDtoReasonEnum? get reason;
  // enum reasonEnum {  cursor_gap,  };

  @BuiltValueField(wireName: r'pointer_version')
  num get pointerVersion;

  TimetableVersionResyncDto._();

  factory TimetableVersionResyncDto([
    void updates(TimetableVersionResyncDtoBuilder b),
  ]) = _$TimetableVersionResyncDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TimetableVersionResyncDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TimetableVersionResyncDto> get serializer =>
      _$TimetableVersionResyncDtoSerializer();
}

class _$TimetableVersionResyncDtoSerializer
    implements PrimitiveSerializer<TimetableVersionResyncDto> {
  @override
  final Iterable<Type> types = const [
    TimetableVersionResyncDto,
    _$TimetableVersionResyncDto,
  ];

  @override
  final String wireName = r'TimetableVersionResyncDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TimetableVersionResyncDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'required';
    yield serializers.serialize(
      object.required_,
      specifiedType: const FullType(bool),
    );
    yield r'reason';
    yield object.reason == null
        ? null
        : serializers.serialize(
            object.reason,
            specifiedType: const FullType.nullable(
              TimetableVersionResyncDtoReasonEnum,
            ),
          );
    yield r'pointer_version';
    yield serializers.serialize(
      object.pointerVersion,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TimetableVersionResyncDto object, {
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
    required TimetableVersionResyncDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'required':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.required_ = valueDes;
          break;
        case r'reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      TimetableVersionResyncDtoReasonEnum,
                    ),
                  )
                  as TimetableVersionResyncDtoReasonEnum?;
          if (valueDes == null) continue;
          result.reason = valueDes;
          break;
        case r'pointer_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.pointerVersion = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TimetableVersionResyncDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TimetableVersionResyncDtoBuilder();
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

class TimetableVersionResyncDtoReasonEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'cursor_gap')
  static const TimetableVersionResyncDtoReasonEnum cursorGap =
      _$timetableVersionResyncDtoReasonEnum_cursorGap;

  static Serializer<TimetableVersionResyncDtoReasonEnum> get serializer =>
      _$timetableVersionResyncDtoReasonEnumSerializer;

  const TimetableVersionResyncDtoReasonEnum._(String name) : super(name);

  static BuiltSet<TimetableVersionResyncDtoReasonEnum> get values =>
      _$timetableVersionResyncDtoReasonEnumValues;
  static TimetableVersionResyncDtoReasonEnum valueOf(String name) =>
      _$timetableVersionResyncDtoReasonEnumValueOf(name);
}
