//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'draft_selection_dto.g.dart';

/// DraftSelectionDto
///
/// Properties:
/// * [offeringId] - Published offering selected
/// * [sectionId] - Exact section chosen; retained by the draft but no seat is allocated until the independent commit
@BuiltValue()
abstract class DraftSelectionDto
    implements Built<DraftSelectionDto, DraftSelectionDtoBuilder> {
  /// Published offering selected
  @BuiltValueField(wireName: r'offering_id')
  String get offeringId;

  /// Exact section chosen; retained by the draft but no seat is allocated until the independent commit
  @BuiltValueField(wireName: r'section_id')
  String? get sectionId;

  DraftSelectionDto._();

  factory DraftSelectionDto([void updates(DraftSelectionDtoBuilder b)]) =
      _$DraftSelectionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(DraftSelectionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<DraftSelectionDto> get serializer =>
      _$DraftSelectionDtoSerializer();
}

class _$DraftSelectionDtoSerializer
    implements PrimitiveSerializer<DraftSelectionDto> {
  @override
  final Iterable<Type> types = const [DraftSelectionDto, _$DraftSelectionDto];

  @override
  final String wireName = r'DraftSelectionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    DraftSelectionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'offering_id';
    yield serializers.serialize(
      object.offeringId,
      specifiedType: const FullType(String),
    );
    if (object.sectionId != null) {
      yield r'section_id';
      yield serializers.serialize(
        object.sectionId,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    DraftSelectionDto object, {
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
    required DraftSelectionDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'offering_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.offeringId = valueDes;
          break;
        case r'section_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.sectionId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  DraftSelectionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = DraftSelectionDtoBuilder();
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
