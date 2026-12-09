//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'boarding_return_discrepancy_list_item_view.g.dart';

/// BoardingReturnDiscrepancyListItemView
///
/// Properties:
/// * [id]
/// * [exeatId]
/// * [kind]
/// * [observedAt]
/// * [createdAt]
/// * [status]
@BuiltValue()
abstract class BoardingReturnDiscrepancyListItemView
    implements
        Built<
          BoardingReturnDiscrepancyListItemView,
          BoardingReturnDiscrepancyListItemViewBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'exeat_id')
  String get exeatId;

  @BuiltValueField(wireName: r'kind')
  String get kind;

  @BuiltValueField(wireName: r'observed_at')
  DateTime get observedAt;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  @BuiltValueField(wireName: r'status')
  String get status;

  BoardingReturnDiscrepancyListItemView._();

  factory BoardingReturnDiscrepancyListItemView([
    void updates(BoardingReturnDiscrepancyListItemViewBuilder b),
  ]) = _$BoardingReturnDiscrepancyListItemView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(BoardingReturnDiscrepancyListItemViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<BoardingReturnDiscrepancyListItemView> get serializer =>
      _$BoardingReturnDiscrepancyListItemViewSerializer();
}

class _$BoardingReturnDiscrepancyListItemViewSerializer
    implements PrimitiveSerializer<BoardingReturnDiscrepancyListItemView> {
  @override
  final Iterable<Type> types = const [
    BoardingReturnDiscrepancyListItemView,
    _$BoardingReturnDiscrepancyListItemView,
  ];

  @override
  final String wireName = r'BoardingReturnDiscrepancyListItemView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    BoardingReturnDiscrepancyListItemView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'exeat_id';
    yield serializers.serialize(
      object.exeatId,
      specifiedType: const FullType(String),
    );
    yield r'kind';
    yield serializers.serialize(
      object.kind,
      specifiedType: const FullType(String),
    );
    yield r'observed_at';
    yield serializers.serialize(
      object.observedAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    BoardingReturnDiscrepancyListItemView object, {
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
    required BoardingReturnDiscrepancyListItemViewBuilder result,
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
        case r'exeat_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.exeatId = valueDes;
          break;
        case r'kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.kind = valueDes;
          break;
        case r'observed_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.observedAt = valueDes;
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
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.status = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  BoardingReturnDiscrepancyListItemView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = BoardingReturnDiscrepancyListItemViewBuilder();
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
