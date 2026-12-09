//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'library_custody_transition_dto.g.dart';

/// LibraryCustodyTransitionDto
///
/// Properties:
/// * [id]
/// * [copyId]
/// * [version]
/// * [event] - registered, on_loan, returned, lost, damaged, restored, retired
/// * [condition]
/// * [recordedBy]
/// * [createdAt]
@BuiltValue()
abstract class LibraryCustodyTransitionDto
    implements
        Built<LibraryCustodyTransitionDto, LibraryCustodyTransitionDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'copy_id')
  String get copyId;

  @BuiltValueField(wireName: r'version')
  num get version;

  /// registered, on_loan, returned, lost, damaged, restored, retired
  @BuiltValueField(wireName: r'event')
  String get event;

  @BuiltValueField(wireName: r'condition')
  String get condition;

  @BuiltValueField(wireName: r'recorded_by')
  String get recordedBy;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  LibraryCustodyTransitionDto._();

  factory LibraryCustodyTransitionDto([
    void updates(LibraryCustodyTransitionDtoBuilder b),
  ]) = _$LibraryCustodyTransitionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LibraryCustodyTransitionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LibraryCustodyTransitionDto> get serializer =>
      _$LibraryCustodyTransitionDtoSerializer();
}

class _$LibraryCustodyTransitionDtoSerializer
    implements PrimitiveSerializer<LibraryCustodyTransitionDto> {
  @override
  final Iterable<Type> types = const [
    LibraryCustodyTransitionDto,
    _$LibraryCustodyTransitionDto,
  ];

  @override
  final String wireName = r'LibraryCustodyTransitionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LibraryCustodyTransitionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'copy_id';
    yield serializers.serialize(
      object.copyId,
      specifiedType: const FullType(String),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(num),
    );
    yield r'event';
    yield serializers.serialize(
      object.event,
      specifiedType: const FullType(String),
    );
    yield r'condition';
    yield serializers.serialize(
      object.condition,
      specifiedType: const FullType(String),
    );
    yield r'recorded_by';
    yield serializers.serialize(
      object.recordedBy,
      specifiedType: const FullType(String),
    );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LibraryCustodyTransitionDto object, {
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
    required LibraryCustodyTransitionDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
          break;
        case r'copy_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.copyId = valueDes;
          break;
        case r'version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.version = valueDes;
          break;
        case r'event':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.event = valueDes;
          break;
        case r'condition':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.condition = valueDes;
          break;
        case r'recorded_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.recordedBy = valueDes;
          break;
        case r'created_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.createdAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LibraryCustodyTransitionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LibraryCustodyTransitionDtoBuilder();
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
