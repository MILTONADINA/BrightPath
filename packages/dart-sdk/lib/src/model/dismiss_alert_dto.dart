//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'dismiss_alert_dto.g.dart';

/// DismissAlertDto
///
/// Properties:
/// * [reason]
@BuiltValue()
abstract class DismissAlertDto
    implements Built<DismissAlertDto, DismissAlertDtoBuilder> {
  @BuiltValueField(wireName: r'reason')
  String? get reason;

  DismissAlertDto._();

  factory DismissAlertDto([void updates(DismissAlertDtoBuilder b)]) =
      _$DismissAlertDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(DismissAlertDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<DismissAlertDto> get serializer =>
      _$DismissAlertDtoSerializer();
}

class _$DismissAlertDtoSerializer
    implements PrimitiveSerializer<DismissAlertDto> {
  @override
  final Iterable<Type> types = const [DismissAlertDto, _$DismissAlertDto];

  @override
  final String wireName = r'DismissAlertDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    DismissAlertDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.reason != null) {
      yield r'reason';
      yield serializers.serialize(
        object.reason,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    DismissAlertDto object, {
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
    required DismissAlertDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reason = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  DismissAlertDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = DismissAlertDtoBuilder();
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
