//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'duty_choice_dto.g.dart';

/// DutyChoiceDto
///
/// Properties:
/// * [id] - The duty (operation id) a pair names
/// * [label]
/// * [group]
@BuiltValue()
abstract class DutyChoiceDto
    implements Built<DutyChoiceDto, DutyChoiceDtoBuilder> {
  /// The duty (operation id) a pair names
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'label')
  String get label;

  @BuiltValueField(wireName: r'group')
  String get group;

  DutyChoiceDto._();

  factory DutyChoiceDto([void updates(DutyChoiceDtoBuilder b)]) =
      _$DutyChoiceDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(DutyChoiceDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<DutyChoiceDto> get serializer =>
      _$DutyChoiceDtoSerializer();
}

class _$DutyChoiceDtoSerializer implements PrimitiveSerializer<DutyChoiceDto> {
  @override
  final Iterable<Type> types = const [DutyChoiceDto, _$DutyChoiceDto];

  @override
  final String wireName = r'DutyChoiceDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    DutyChoiceDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'label';
    yield serializers.serialize(
      object.label,
      specifiedType: const FullType(String),
    );
    yield r'group';
    yield serializers.serialize(
      object.group,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    DutyChoiceDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object,
            specifiedType: specifiedType)
        .toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required DutyChoiceDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.id = valueDes;
          break;
        case r'label':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.label = valueDes;
          break;
        case r'group':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.group = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  DutyChoiceDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = DutyChoiceDtoBuilder();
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
