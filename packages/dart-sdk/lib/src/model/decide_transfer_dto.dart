//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'decide_transfer_dto.g.dart';

/// DecideTransferDto
///
/// Properties:
/// * [approved] - Whether the transfer is approved
/// * [notes] - Optional decision notes
@BuiltValue()
abstract class DecideTransferDto
    implements Built<DecideTransferDto, DecideTransferDtoBuilder> {
  /// Whether the transfer is approved
  @BuiltValueField(wireName: r'approved')
  bool get approved;

  /// Optional decision notes
  @BuiltValueField(wireName: r'notes')
  String? get notes;

  DecideTransferDto._();

  factory DecideTransferDto([void updates(DecideTransferDtoBuilder b)]) =
      _$DecideTransferDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(DecideTransferDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<DecideTransferDto> get serializer =>
      _$DecideTransferDtoSerializer();
}

class _$DecideTransferDtoSerializer
    implements PrimitiveSerializer<DecideTransferDto> {
  @override
  final Iterable<Type> types = const [DecideTransferDto, _$DecideTransferDto];

  @override
  final String wireName = r'DecideTransferDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    DecideTransferDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'approved';
    yield serializers.serialize(
      object.approved,
      specifiedType: const FullType(bool),
    );
    if (object.notes != null) {
      yield r'notes';
      yield serializers.serialize(
        object.notes,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    DecideTransferDto object, {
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
    required DecideTransferDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'approved':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.approved = valueDes;
          break;
        case r'notes':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.notes = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  DecideTransferDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = DecideTransferDtoBuilder();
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
