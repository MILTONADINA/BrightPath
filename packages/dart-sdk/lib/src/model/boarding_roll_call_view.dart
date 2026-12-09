//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/date.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'boarding_roll_call_view.g.dart';

/// BoardingRollCallView
///
/// Properties:
/// * [id]
/// * [dormitoryId]
/// * [rollDate]
/// * [version]
@BuiltValue()
abstract class BoardingRollCallView
    implements Built<BoardingRollCallView, BoardingRollCallViewBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'dormitory_id')
  String get dormitoryId;

  @BuiltValueField(wireName: r'roll_date')
  Date get rollDate;

  @BuiltValueField(wireName: r'version')
  int get version;

  BoardingRollCallView._();

  factory BoardingRollCallView([void updates(BoardingRollCallViewBuilder b)]) =
      _$BoardingRollCallView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(BoardingRollCallViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<BoardingRollCallView> get serializer =>
      _$BoardingRollCallViewSerializer();
}

class _$BoardingRollCallViewSerializer
    implements PrimitiveSerializer<BoardingRollCallView> {
  @override
  final Iterable<Type> types = const [
    BoardingRollCallView,
    _$BoardingRollCallView,
  ];

  @override
  final String wireName = r'BoardingRollCallView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    BoardingRollCallView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'dormitory_id';
    yield serializers.serialize(
      object.dormitoryId,
      specifiedType: const FullType(String),
    );
    yield r'roll_date';
    yield serializers.serialize(
      object.rollDate,
      specifiedType: const FullType(Date),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(int),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    BoardingRollCallView object, {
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
    required BoardingRollCallViewBuilder result,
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
        case r'dormitory_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.dormitoryId = valueDes;
          break;
        case r'roll_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(Date),
                  )
                  as Date;
          result.rollDate = valueDes;
          break;
        case r'version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.version = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  BoardingRollCallView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = BoardingRollCallViewBuilder();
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
